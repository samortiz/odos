import { ScaledCache } from "./scaled";
import { AnimalBrain, Brain, CompanionBrain, type DenSpot, type NpcBrain, type Pack, type Wild, listens } from "./ai";
import { type SpriteSheet, loadLayer, loadSheet, recolour, recolourWith, variantNames } from "./assets";
import { type DepthLayer, mergeLayers, pixelsOf } from "./layers";
import { Animator } from "./animator";
import { CORPSE_SECS, Character, STALK, type World } from "./character";
import { AILMENTS, type Ailment, type AttackDef, DENS, DEFS, type DamageKind, type Inflict, type Kin, RIDER_SHEET, SHEETS, type SheetKey, LAIR_ASSET, WEAPONS, WEB_ASSET, ofKin } from "./defs";
import type { Edge as WeaponEdge } from "./gear";
import { Input } from "./input";
import { type Facing, HALF_W, PIXELS_PER_METER, compassDirToWorld, facingFor, facingVector, screenToWorld, worldToScreen, type Vec2 } from "./iso";
import { type Landscape, baseVariants, opaqueAt, treeHitAt } from "./landscape";
import { GameMap, mulberry32 } from "./map";
import { AMBUSH_MOUTH, type Ambush, type CompiledMap, type Door, EDGES, type Edge, buildFields, deckDistance, edgeCoords, fromEdge } from "./mapdata";
import { type Prop, type Slice, chimneyPoints, doorPoints, frontDepth, lift, placeProps, setDown, setState, yawOffset, yawsOf } from "./props";
import { RIPPLE, SPARKLE, SPOT_STRIDE, STREAK } from "./paint";
import { Terrain } from "./terrain";
import { Panel } from "./panel";
import { CONTROLS, Menu, type SlotInfo } from "./menu";
import {
  BLOCK_STOPS, CHOP_TIME, coinText, levelNeed, splitCoins, Chests, HOTBAR_SIZE, type Pile, type Look, DRESS_TIME, FISH_EMPTY, FISH_FORGET, FISH_PRESSURE, FISH_REACH, FISH_STOCK, FISH_WAIT, type FishingSpot, HAUNT_TEXT, LATE_LAND, MEAL_SECS, strikeWindow, Hero, type HeroData, ITEMS, type Note, SAVE_VERSION, type SkillId, type Stack,
  RIDE_SPEED, TREE_LOADS, WOOD, bigChance, biteScale, castReach, fishLand, hideChance, meatShare, pickFish, primeChance, timberChance, sortOf, weaponPractice, workScale, yewChance,
} from "./rpg";
import { Dialogue } from "./dialogue";
import { iconSvg } from "./icons";
import { FORAGE_TIME, PLANTS, type PlantDef, SMALL_REGROW, firstLevel, forageDouble, forageSpoil, partXp, pickPart, plantLoads, plantRegrow } from "./forage";
import { Hotbar } from "./hotbar";
import { SPELLS, type SpellDef, type SpellEffect, type SpellId, cannotCast, spellKind, spellPower } from "./magic";
import { Almanac } from "./almanac";
import { BOOK_TABS, Book, type BookTab } from "./book";
import { Cooking } from "./cooking";
import { VIRTUES, VIRTUE_IDS } from "./dishes";
import { type Place, areaOf } from "./journal";
import { Shop, ShopWindow } from "./shop";
import { BankWindow } from "./bank";
import { GiftWindow, noteHint } from "./gifts";
import { type HorseState, People, type PersonDef, Talk, opinionWord } from "./talk";
import { questMarks, worldPoint } from "./questmarks";
import { PEOPLE, personFor } from "./people";
import { MAX_PARTY, Party, pickProvision } from "./party";
import { DAY_SECONDS, type Light, Lighting, ambient, bedtime, clockText, darkness, dayOf, hourOf, wakeClock } from "./daytime";
import { type Stop, type WorldIndex, bedOwner, doingAt, keepsDays, placeOf, stopAndPrior, stopNow, stopsOf, wayOut } from "./schedule";

export type { WorldIndex } from "./schedule";

// Chimney smoke: puffs per chimney, seconds a puff lasts, metres it rises and drifts
// downwind (screen right) in that time, and the screen height of one metre of world height
// per metre of sprite scale (the camera looks down at 30 degrees: cos 30).
/** How near (m) a plant that can be foraged must come to be known (the almanac's Plants). */
const PLANT_KNOW = 7;
/** How far the book's map zooms in, from the whole island. */
const MAP_ZOOM_MAX = 8;
/** A name on the book's map, and the zoom from which it shows (Game.mapNames). */
interface MapName {
  name: string;
  at: [number, number];
  kind: "town" | "feature" | "water" | "country" | "house";
  angle?: number;
  from: number;
}

const SMOKE_PUFFS = 16;
const SMOKE_LIFE = 5.5;
const SMOKE_RISE = 3.6;
const SMOKE_WIND = 1.4;
const SMOKE_UP = Math.cos(Math.PI / 6);

const ZOOMS = [0.75, 1, 1.5, 2];
/** Seconds to fade out (and in again) when changing maps. */
const FADE = 0.35;
/** How far inside the new map the player arrives, metres. */
const ARRIVE_INSET = 1.5;
/** Opacity of a prop with a character behind it. */
const FADED = 0.45;
/** Half a character sprite's width, in screen columns (one column per metre of x - y). */
const CHARACTER_HALF_WIDTH = 0.6;
/** How close to a door point the player must come to go through, metres. */
const DOOR_REACH = 0.7;
/** A click this close to a door point on the ground (metres), or on the doorway drawn above it
 *  (DOOR_PICK_W wide either side, DOOR_PICK_H tall, metres), walks through the door. */
const DOOR_PICK = 1.2;
const DOOR_PICK_W = 0.6;
const DOOR_PICK_H = 2.6;
/** How much further than a body's own radius the player's (and companions') arrows and bolts
 *  strike, metres: a slightly thicker line, so a shot that looks on target is. */
const SHOT_SLACK = 0.15;
/** Where the player wakes after a death: in their cottage (maps/int_player_home.toml), on
 *  the floor beside the bed (home_bed, at 5.4, 1.15). */
const HOME_BED = { map: "int_player_home", at: { x: 4.5, y: 2.2 } };
/** The share of the purse lost with a death (whoever found the body helped themselves).
 *  Coin in the bank (bank.ts) is safe. */
const DEATH_PURSE_LOSS = 0.25;
/** How far round a fallen log's ground a click still picks it, metres (Game.onLog). */
const LOG_PICK = 0.5;
/** How close the player comes to someone to talk, metres between their edges (far enough to
 *  talk across a shop's counter), and how far apart they may drift before the conversation is
 *  broken off. */
const TALK_REACH = 1.6;
const TALK_LEAVE = 4;
/** Opinion lost by someone the player hits, by those who see it (within WITNESS metres), and
 *  by everyone on the map when someone is killed. */
const HIT_OPINION = -25;
const WITNESS_OPINION = -8;
const WITNESS = 15;
const KILL_OPINION = -25;
/** Opinion lost by each person who sees the player (or their party) kill someone's stock or
 *  pet: awake, on the map, within STOCK_WITNESS metres, with nothing in the way. Those who
 *  don't see it never know. */
const STOCK_OPINION = -15;
const STOCK_WITNESS = 18;
/** How close the player must be to a prop to change its state (open a gate), metres. */
const USE_REACH = 2.2;
/** How deep water must be to fish in (how far out a line goes is castReach in rpg.ts, by
 *  Fishing level); how close the player comes to a tree or a carcass to work it. */
const FISH_DEPTH = 0.3;
/** Water glints and ripples this close to a bridge or dock, metres, are not drawn (they would
 *  show on the deck, or drift onto it). */
const DECK_SPOT_MARGIN = 0.6;
/** A cast's haunts, in a word each, for the label over the player while fishing. */
const SPOT_WORD: Record<keyof typeof HAUNT_TEXT, string> = { deep: "deep", fast: "fast water", slack: "slack water", cover: "shade", meeting: "where waters meet", out: "well out" };
/** How fast a fish taking the bait draws the float along the water, m/s. */
const FLOAT_DRIFT = 0.9;
const CHOP_REACH = 1.4;
/** Where the rod's tip is in the explorer's fish state: metres ahead of the feet and up. */
const ROD_TIP: [ahead: number, up: number] = [1.15, 2.0];
const DRESS_REACH = 1.0;
/** A fish's shadow coming to the float: from how far (metres), how near its mouth hangs, and its
 *  opacity. Its kind's `ways` (rpg.ts) give its size, shape and how quickly it swims in. */
const FISH_SHADOW = { far: 2.6, near: 0.2, alpha: 0.2 };
/** Seconds to take what a body gives by hand (a leech's bait: its def's `remains`). */
const REMAINS_TIME = 1.2;
/** How close the player comes to a pile on the ground to pick it up, metres; how far from
 *  the player a dropped stack lands; and a pile's icon size, zoom-1 pixels. */
const PICKUP_REACH = 1.2;
const DROP_RANGE: [number, number] = [0.7, 1.4];
const PILE_SIZE = 13;
/** The player's arrows: the chance one that missed lies where it fell to be picked up again
 *  (in the dry), the chance one that struck can be pulled out of the body, how close piles of
 *  the same arrows gather into one, metres, and seconds to pull arrows from a body. */
const ARROW_FOUND = 0.5;
const ARROW_PULLED = 0.85;
const ARROW_GATHER = 0.6;
const PULL_TIME = 0.8;
/** Game hours things set down on an outdoor map lie there before someone takes them (indoors
 *  they stay). */
const PILE_HOURS = 72;
/** How near the player sets a thing down, metres from where it goes (further off, they walk
 *  there first). */
const PLACE_REACH = 1.6;
/** How close the player comes to a plant to gather from it, metres (past a shrub's or tree's
 *  collision radius); and how far round a small plant's middle a click still takes it, in
 *  sprite pixels at zoom 1 (they are tiny). */
const FORAGE_REACH = 1.1;
const PLANT_PICK = 7;
/** A plant shorter than this on its sheet (pixels) is gathered kneeling; a tree standing. */
const LOW_PLANT = 160;
/** The landscape state a foraged shrub, tree or log shows while picked over. */
const PICKED = "picked";
/** How close the player comes to a horse to get up on it, metres between their edges. */
const MOUNT_REACH = 0.8;
/** The kinds of horse that carry a saddle (the others are farm or pack beasts). */
const SADDLED: SheetKey[] = ["riding_horse"];
/** The speed the riding horse's walk legs are drawn for at its normal rate, m/s (its sheet's
 *  own walk speed reads low), and its gallop's (the sheet's run speed). */
const HORSE_STRIDE = { walk: 1.3, run: 1.976 };
/** A riding horse left away from home (People.horses): it stands about where it was left
 *  (within STRAY_STAND metres), starts to wander (STRAY_RANGE) after STRAY_WANDER game hours
 *  (about two and a half minutes), and is home again STRAY_HOME hours (a day) after it was
 *  left. One got down from within HOME_NEAR of its home spawn is simply home. */
const STRAY_STAND = 1.2;
const STRAY_RANGE = 9;
const STRAY_WANDER = 6;
const STRAY_HOME = 24;
const HOME_NEAR = 12;
/** Seconds a carcass the player could still butcher or skin lies before it fades. */
const CARCASS_KEEP = 300;
/** Game hours before a wild creature that was killed comes back (on or off its map). */
const RESPAWN_HOURS = 24;
/** Game hours before a killed creature of this kind comes back: its def's `respawn` (real
 *  seconds), or RESPAWN_HOURS. */
const respawnHours = (key: SheetKey): number => {
  const secs = DEFS[key]?.respawn;
  return secs ? (24 * secs) / DAY_SECONDS : RESPAWN_HOURS;
};
/** Share of its max HP a hurt wild creature mends a game hour while the player is away. */
const WILD_MEND = 0.08;
/** Where changed prop states are kept between visits and sessions. */
const SAVE_KEY = "odos.states";
/** Water at least this deep (metres) is a pool a lurker can lie in, and how far from its
 *  spawn point it looks for one (game.ts, poolNear). */
const POOL_DEPTH = 0.12;
const POOL_REACH = 16;
/** How far a wading body sinks below the waterline, as a share of the water's depth. */
const SINK = 0.8;
/** Points up the player's body, in sprite pixels above the feet, tested for being hidden. */
const BODY_POINTS = [12, 40, 70];
/** Save slots in the menu, kept in localStorage as SLOT_KEY + index. */
const SLOTS = 8;
const SLOT_KEY = "odos.save.";

/** A save slot: everything needed to carry on from where it was saved. */
interface Snapshot {
  version: number;
  savedAt: number;
  /** The name the player gave it (absent in saves from before names). */
  name?: string;
  map: string;
  mapName: string;
  pos: Vec2;
  hp: number;
  hero: HeroData;
  chests: ReturnType<Chests["toJSON"]>;
  /** Prop states changed (gates), by map and prop id. */
  states: Record<string, Record<string, string>>;
  /** What people remember (absent in saves from before conversation). */
  people?: ReturnType<People["toJSON"]>;
}

/** Seconds between saves of the character sheet while it changes. */
const HERO_SAVE_EVERY = 2;
/** Recoloured explorer sheets kept for recent outfits (each is a full-size canvas): enough
 *  for the player and a full party, and a change or two. */
const LOOK_CACHE = 4 + MAX_PARTY;
/** How near a member must be to hand things over, metres; further than TRADE_LEAVE the open
 *  kit closes. A member further than LOST from the player catches up at once. */
const TRADE_REACH = 6;
const TRADE_LEAVE = 8;
const LOST = 28;
/** Seconds a cut-down member lies before getting up (once no foe is near), and how near a foe
 *  keeps them down, metres. */
const DOWN_TIME = 8;
const DOWN_FOE = 6;
/** Seconds a line spoken by a member stays over their head. */
const BARK_TIME = 4.5;
/** Sleeping: seconds fading to black, lying in the dark, and fading back in. */
const SLEEP_OUT = 0.9;
const SLEEP_HOLD = 1.6;
const SLEEP_IN = 1.1;
/** A clicked-for walk round obstacles is given up when it is longer than the straight line
 *  by this much: so many times it, and a few metres more (paths, game.ts moveTo). */
const DETOUR_RATIO = 2.5;
const DETOUR_SLACK = 12;
/** How near a foe must be to keep the player from sleeping, metres. */
const SLEEP_FOE = 18;
/** Seconds between looks at everyone's day, and seconds someone may take to walk to a spot
 *  before they are simply put there (or, walking out, gone). */
const DAY_TICK = 0.5;
const DAY_WALK_LIMIT = 90;
/** How high a mattress is, metres: a sleeper is drawn lying on it. */
const BED_TOP = 0.42;
/** Blankets over sleepers: how much of the bed's head end is left uncovered (pillow and
 *  head), metres; how far the blanket rises over the body and hangs down the bed's sides,
 *  metres; and the wools they are woven in (picked per bed). */
const BLANKET_HEAD = 0.78;
const BLANKET_RISE = 0.08;
const BLANKET_HANG = 0.22;
/** Half the width of the pillow end a sleeper's head may show in, metres (their arms, flung
 *  out in the pose, are cut off outside it). */
const PILLOW_HALF = 0.3;
/** How far toward the pillow a sleeper lies from the middle of the bed, metres. */
const SLEEPER_UP = 0.18;
const BLANKET_WOOLS: [number, number, number][] = [[150, 58, 44], [62, 84, 128], [168, 142, 104], [86, 104, 64], [120, 70, 96]];
const LINEN: [number, number, number] = [226, 218, 196];
/** What someone woken mumbles, when they have nothing of their own to say. */
const MUMBLES = ["Mmph... go 'way...", "Zzz... wha'? ...No.", "Is it morning? It's not morning.", "Zzz..."];
/** Seconds of play between autosaves of the clock. */
const CLOCK_SAVE_EVERY = 10;


/** A trade the player is at, or walking to: fishing at a spot in the water, cutting a tree,
 *  or butchering or skinning a carcass. `t` counts up to `need` seconds. */
type Work = ({ kind: "fish"; spot: Vec2; cast?: Cast; at?: FishingSpot } | { kind: "chop"; prop: Prop } | { kind: "dress"; body: Character; skill: "butchery" | "skinning" }
  | { kind: "remains"; body: Character }
  | { kind: "arrows"; body: Character }
  | { kind: "forage"; prop: Prop; plant: PlantDef; small: boolean })
  & { t: number; need: number; swing: number };

/**
 * A line in the water. It waits for a fish (the float rocks gently, job.t up to job.need),
 * then a fish nibbles (the float bounces: striking now is too soon and loses it), then it takes
 * the bait: the float goes under, or is drawn steadily sideways, and the player has
 * strikeWindow seconds to strike (a click on the water or Space). Too slow, and it is usually
 * gone. `t` counts seconds in the phase, `until` is when the phase ends.
 */
interface Cast {
  phase: "wait" | "nibble" | "take";
  t: number;
  until: number;
  /** When each bounce of a nibble starts, seconds into it. */
  bounces: number[];
  /** Whether the nibbling fish will take the bait, or lose interest. */
  takes: boolean;
  /** How it takes: under, or away along `dir` (world, unit). */
  how: "sink" | "drift";
  dir: Vec2;
  /** The way the coming fish's shadow swims in to the float from (world, unit), and, after one
   *  has swum off, the way it went and when (seconds into this wait). */
  from: Vec2;
  gone?: { dir: Vec2; t: number; fish: Fish };
  /** The fish coming to the bait (it decides how it bites, and its shadow). */
  fish: Fish;
}
type Fish = ReturnType<typeof pickFish>;

/** Water being fished: within FISH_REACH of (x, y), it held `stock` fish and `caught` have been
 *  taken, the last at game hour `last`; emptied, it is fished out until game hour `empty`. */
interface FishGround {
  x: number;
  y: number;
  stock: number;
  caught: number;
  last: number;
  empty?: number;
}

/** What a character is drawn in and fights with, as last set (dress). */
interface Outfit {
  look: string;
  layers: string;
  /** The weapon kind armed, and whether it shoots (a charged item does while it has charges). */
  weapon: string;
}
const newOutfit = (): Outfit => ({ look: "", layers: "", weapon: "" });

interface Floater {
  pos: Vec2;
  text: string;
  color: string;
  t: number;
  big: boolean;
}

/** An arrow in flight, at shoulder height. */
interface Arrow {
  pos: Vec2;
  /** Unit direction of flight. */
  dir: Vec2;
  speed: number;
  /** Metres it can still fly. */
  left: number;
  from: Character;
  knockback: number;
  /** What it harms by (pierce, for any bow) and what it may leave in the wound. */
  kind: DamageKind;
  inflicts?: Inflict;
  /** Its harm, when it is not its archer's present attack's (a thrown boulder). */
  damage?: [number, number];
  /** Drawn as a boulder rather than an arrow. */
  missile?: "boulder";
  /** The player's arrow (its item id): it may be found again where it falls, or pulled from
   *  what it struck. */
  ammo?: string;
}

/** A spell's bolt in flight (Magic Missile, Firebolt), at shoulder height like an arrow. */
/** A breath of fire in progress (AttackDef.breath): a cone from `from` along its aim,
 *  swept from side to side, hurting everyone in it every half second. */
interface Breath {
  from: Character;
  attack: AttackDef;
  /** Seconds it has run, and until its next harm. */
  t: number;
  tick: number;
  /** Where it points now (the aim, swept). */
  dir: Vec2;
}

/** A flame of a breath, flying out along it (drawn additively). */
interface Flame {
  pos: Vec2;
  vel: Vec2;
  height: number;
  t: number;
  life: number;
  size: number;
}

/** A scorch mark on the ground where a breath passed; it fades. */
interface Scorch {
  pos: Vec2;
  radius: number;
  t: number;
  life: number;
}

interface Bolt {
  pos: Vec2;
  dir: Vec2;
  speed: number;
  left: number;
  from: Character;
  damage: [number, number];
  knockback: number;
  /** Its spell's harm (fire, frost, or plain spellcraft), for resistances. */
  kind: DamageKind;
  /** Holds whoever it strikes to the spot this many seconds (Frost Shard). */
  hold?: number;
  color: string;
  /** Radius drawn, metres. */
  size: number;
  /** Hurts every foe this many metres round where it lands (half damage), if set. */
  burst?: number;
  /** What it may leave in the wound. */
  inflicts?: Inflict;
  /** Lightning: leaps on to so many more foes near the one struck. */
  chain?: number;
  /** Flies on through everyone in its path (each struck once). */
  pierce?: boolean;
  struck?: Set<Character>;
}

/** A flash of spellcraft that grows and fades: a bolt's impact, a blast, a cast. */
interface Burst {
  pos: Vec2;
  /** Metres it grows to, and how high above the ground it is drawn. */
  radius: number;
  height: number;
  color: string;
  t: number;
  life: number;
  /** A ring on the ground (a blast, a binding) rather than a glow in the air. */
  ring?: boolean;
}

/** How far lightning leaps from one foe to the next, metres. */
const CHAIN_REACH = 4.5;
/** How long a called creature takes to fade out once its time is up, seconds. */
const ALLY_FADE = 1.2;
/** Creatures this strong are not frightened, fetched or befriended by spells (a dragon). */
const FEARLESS_HP = 400;
/** Blink does not land in water deeper than this, metres. */
const BLINK_DEPTH = 0.5;

/** How far a hunting beast springs at its quarry as it bites, metres. */
const POUNCE = 1.6;

/** How far the player steps in on a melee blow at a foe just out of reach, metres. */
const LUNGE = 0.8;

/** Arrows fly this high above the ground, metres, and are drawn this long. */
const ARROW_HEIGHT = 1.3;
const ARROW_LENGTH = 0.75;

interface Npc {
  c: Character;
  brain: NpcBrain;
  key: SheetKey;
  home: Vec2;
  /** Colour variant of its sheet ("base" for the sheet as drawn). */
  variant: string;
  /** Who it is, for those who talk (townsfolk): its memory id and conversation. */
  who: { id: string; def: PersonDef } | null;
  /** A companion's gear and bag (party.ts), and what they are drawn in. */
  kit?: Hero;
  outfit?: Outfit;
  /** Seconds a member has lain cut down. */
  downed?: number;
  /** Called up by a spell (a summoned hound) or won over by one (Beast Friend): seconds left
   *  at the player's side, and for a befriended animal its own brain and side to go back to. */
  summoned?: { left: number; was?: { brain: NpcBrain; faction: Character["faction"] } };
  /** Seconds until a member may eat or drink again. */
  eat?: number;
  /** Seconds left before someone who has left the party is gone from this map. */
  leaving?: number;
  /** Someone with a day (schedule.ts): the stop they are keeping (null: none yet, so the
   *  next look at the clock sends them on their way), and whether they are walking out of
   *  the map to keep it. */
  day?: { stop: Stop | null; out: boolean };
  /** The bed they lie asleep in. */
  bed?: Prop;
  /** Seated: the stool or bench under them, if any (they are drawn just after it). */
  seat?: { prop: Prop | null };
  /** From its spawn, kept for when it respawns: its habits, its den's mouth, its pack. */
  keep?: AnimalBrain["keep"];
  hours?: Brain["hours"];
  den?: Vec2 | null;
  pack?: Pack;
  /** A spider's lair by its webs (ai.ts, Brain.lair). */
  lair?: Vec2;
  /** A wild creature's spawn slot ("<group>.<index>"), under which People.wild keeps it. */
  slot?: string;
  /** A riding horse: its home spawn ("<map>/<slot>", its People.horses key), and the point
   *  of that spawn on its home map. */
  horse?: string;
  stable?: Vec2;
}

/** A wild creature killed on this map, waiting out RESPAWN_HOURS (from `due`) to come back. */
type Unborn = Pick<Npc, "key" | "home" | "variant" | "keep" | "hours" | "den" | "pack" | "lair"> & { slot: string; due: number };

/** A spider's ground web (defs.ts, spins): it holds whoever walks into it for WEB_HOLD seconds
 *  (and rouses the spiders in the lair by it), until it is cut with a blade or burned; torn,
 *  it is spun again WEB_RESPIN seconds later while a spider of its lair lives. */
interface Web {
  prop: Prop;
  r: number;
  lair: Vec2;
  /** Seconds until it is whole again; 0: whole. */
  torn: number;
  /** Who it holds just now. */
  holding: Character | null;
}
const WEB_HOLD = 4;
const WEB_RESPIN = 90;
/** Share of a web's radius that catches a body walking in. */
const WEB_CATCH = 0.6;

/** A line spoken over someone's head. */
interface Bark {
  c: Character;
  text: string;
  t: number;
}


const MAPS = `${import.meta.env.BASE_URL}assets/maps/`;

/** The character kinds a map spawns. */
function spawnKinds(data: CompiledMap): SheetKey[] {
  const ambush = (data.ambushes ?? []).flatMap((a) => [a.sentry, ...a.foes.map((f) => f.kind)]);
  return [...new Set([...data.spawns.map((g) => g.kind), ...ambush].filter((k): k is SheetKey => k in DEFS && k !== "explorer"))];
}

/** An ambush on this map (mapdata.ts, Ambush), as it stands: its sentry, and once sprung, the
 *  band that came out of the caves. */
interface AmbushRun {
  def: Ambush;
  sentry: Npc;
  band: Npc[];
  sprung: boolean;
  pack: Pack;
}
/** The People.wild key under which a beaten ambush is remembered until it is back. */
const ambushKey = (id: string) => `ambush:${id}`;

/** The kinds of the people whose day takes them into a map at some hour. */
function dayKinds(map: string): SheetKey[] {
  return Object.values(PEOPLE)
    .filter((p) => p.looks && stopsOf(p).some((s) => placeOf(s).map === map))
    .map((p) => p.looks!.kind as SheetKey);
}

export class Game implements World {
  map!: GameMap;
  terrain!: Terrain;
  readonly input: Input;
  /** Props drawn each frame, sorted with the characters (decoration is in the terrain). */
  private props: Prop[] = [];
  /** Small plants that can be foraged: decoration, baked into the ground like the rest, but
   *  left out of it while gathered (Terrain.hidden), by prop index. */
  private plants = new Map<number, Prop>();
  /** Shrubs, trees and dead wood that can be foraged, by prop index: shown in their
   *  "picked" state while picked over (see showPicked). */
  private bushes = new Map<number, Prop>();
  /** Seconds until gathered plants are next checked for having grown back. */
  private regrowTimer = 0;
  private mapName = "";
  /** Changing maps: fading out, loading, then fading in. */
  private transition: { t: number; phase: "out" | "loading" | "in" } | null = null;
  /** The book (book.ts): the map, almanac, bag, quests, party and cooking, one tab at a time. */
  private book!: Book;
  /** A place the book's map is showing (a quest's, from its link): world metres, and its name. */
  private mapFocus: { at: [number, number]; caption: string } | null = null;
  /** How the book's map is zoomed (1: the whole island fits) and the point of the island
   *  picture (its pixels) at the middle of the view. */
  private mapView = { zoom: 1, cx: 0, cy: 0 };
  /** The book map's names, made once (mapNames). */
  private mapNameList: MapName[] | null = null;
  /** Where the player stepped indoors from the island (world metres), to mark them on the map
   *  while they are inside; null out of doors. */
  private outside: Vec2 | null = null;
  /** The left button was down when the book closed: ignored until it is released. */
  private mouseHeld = false;
  /** Set on arriving in a map; cleared once the player is away from every door, so arriving
   *  on a door does not walk straight back out. */
  private doorLock = true;
  /** The trade the player is at (fishing, woodcutting, butchery, skinning), and one walked
   *  toward, begun on arrival. */
  private work: Work | null = null;
  private pendingWork: Work | null = null;
  /** Loads of wood left in each tree cut on this map. */
  private treeLoads = new Map<Prop, number>();
  /** Gatherings left in each shrub or tree foraged on this map (until it is picked over). */
  private plantLoads = new Map<Prop, number>();
  /** Wild creatures killed on this map, not back yet. */
  private unborn: Unborn[] = [];
  /** Carcasses: the trades already worked on each, and how long it has lain. */
  private carcasses = new Map<Character, { done: SkillId[]; age: number }>();
  /** The player's arrows stuck in creatures (alive or dead), by item id: pulled from the body. */
  private stuck = new Map<Character, Record<string, number>>();
  /** Seconds since "No arrows" was last said, so holding the button doesn't repeat it. */
  private noArrowsSaid = 9;
  /** Bodies whose `remains` have been taken. */
  private picked = new WeakSet<Character>();
  /** The horse under the player (its NPC, off the map while ridden), and one walked toward
   *  to mount. The rider sheet (the explorer seated) loads with the game. */
  private ridden: Npc | null = null;
  private mountTarget: Npc | null = null;
  private riderSheet: SpriteSheet | null = null;
  private riderOutfit = newOutfit();
  /** A prop the player walked toward to use (open a gate), used on reaching it. */
  private pendingUse: Prop | null = null;
  /** Stacks set down on the ground, this map's (Chests.pilesOn, saved): they lie until picked
   *  up, outdoors for PILE_HOURS. */
  private piles: Pile[] = [];
  /** Something being set down where the player chooses: a stack from the bag (right-click in
   *  the bag), or a chest of their own being moved (its blockers lifted meanwhile). A left
   *  click sets it down, walking there first if it is out of reach (`pendingPlace`); a right
   *  click or Esc puts it back. */
  private placing: { kind: "item"; index: number; id: string } | { kind: "chest"; prop: Prop; yaw: number } | null = null;
  private pendingPlace: Vec2 | null = null;
  /** A pile walked toward, picked up on arrival; the one under the pointer. */
  private pendingPickup: Pile | null = null;
  private hoveredPile: Pile | null = null;
  /** Item icons drawn on the canvas (SVG as images), by item id. */
  private iconImages = new Map<string, HTMLImageElement>();
  /** The light map multiplied over the world at dusk, night and dawn (daytime.ts). */
  private readonly lighting = new Lighting();
  /** Doors of buildings on this map, whose windows and doorways glow after dark. */
  private litDoors: Vec2[] = [];
  /** Asleep in a bed: seconds since lying down; the clock jumps to morning in the dark. */
  private sleep: { t: number; woke: boolean } | null = null;
  /** Seconds until the next look at everyone's day; and set once this map's people have
   *  been put where their day has them (until then, nobody walks in). */
  private dayTimer = 0;
  private dayPlaced = false;
  /** Blankets drawn for the beds of this map, made once each (see blanket). */
  private blankets = new Map<Prop, { canvas: HTMLCanvasElement; ox: number; oy: number }>();
  private clockSaveTimer = CLOCK_SAVE_EVERY;
  /** Prop states changed by the player: map id -> prop id -> state. */
  private saved: Record<string, Record<string, string>> = loadSaved();
  private overworld: HTMLImageElement | null = null;
  player!: Character;
  npcs: Npc[] = [];
  private brains = new Map<Character, NpcBrain>();
  /** What brains see of the wild: the hour and the creatures about (ai.ts, Wild). */
  private wildList: { c: Character; brain: NpcBrain }[] = [];
  private readonly wild: Wild = {
    hour: 12,
    creatures: () => this.wildList,
    side: () => [this.player, ...this.npcs.filter((n) => n.c.faction === "player").map((n) => n.c)],
    dens: () => this.denSpots,
  };
  /** Sheets loading or loaded, by kind: each is fetched once and kept. */
  private sheetLoads = new Map<SheetKey, Promise<SpriteSheet>>();
  /** This map's webs, and the dens animals may hide in (ai.ts, DenSpot). */
  private webs: Web[] = [];
  private denSpots: DenSpot[] = [];
  /** Spawn groups (by index) whose lair and webs are laid this visit. */
  private webbed = new Map<number, Vec2 | null>();
  /** This map's ambushes (springAmbush). */
  private ambushes: AmbushRun[] = [];
  /** The current map's named packs (a spawn's `pack`), so spawns of different kinds run as one. */
  private namedPacks = new Map<string, Pack>();
  /** Recoloured copies of sheets, by "kind/variant", made when first needed. */
  private variantSheets = new Map<string, SpriteSheet>();
  /** Compiled maps loading or loaded, as text: parsed afresh on each visit. */
  private mapLoads = new Map<string, Promise<string>>();
  /** Every prop placed on the current map, decoration included (`props` is the standing ones). */
  private placed: Prop[] = [];
  /** The outdoor map left for an interior, kept built for the way back out (loadMap). */
  private kept: { map: GameMap; props: Prop[]; terrain: Terrain } | null = null;
  /** Counts map loads, so a sheet that arrives after the player has left spawns nothing. */
  private loads = 0;
  private rng = mulberry32(1234);

  private zoomIndex = ZOOMS.length - 1;
  /** Sprites resampled for the current zoom when zoomed out. */
  private readonly scaled = new ScaledCache();
  private cam: Vec2 = { x: 0, y: 0 };
  private shake = 0;
  private hitStop = 0;
  private time = 0;
  private floaters: Floater[] = [];
  private arrows: Arrow[] = [];
  private bolts: Bolt[] = [];
  private breaths: Breath[] = [];
  private flames: Flame[] = [];
  private scorches: Scorch[] = [];
  private bursts: Burst[] = [];
  /** A spell from a hotbar click (or the book) waiting for a click on its target; `index` is
   *  its hotbar square, if it came from one. */
  private aiming: { spell: SpellId; index: number | null } | null = null;
  /** Seconds before each spell can be cast again, and the wait each began with. */
  private spellWait: Partial<Record<SpellId, { left: number; of: number }>> = {};
  /** Seconds a Will-o'-Wisp has left to follow the player. */
  private wisp = 0;
  /** How far the light at the player's shoulder reaches (the spell that called it). */
  private wispRadius = 7;
  /** What the player is drawn in and fights with. */
  private playerOutfit = newOutfit();
  private barks: Bark[] = [];
  private marker: { pos: Vec2; t: number } | null = null;

  // Player click-to-move / click-to-attack state.
  private playerPath: Vec2[] | null = null;
  /** The current walk has already been re-planned once after sticking. */
  private stuckRetried = false;
  private attackTarget: Character | null = null;
  /** A right click on the ground: swing once the path there is walked. */
  private attackOnArrival = false;
  /** A right click on a creature with a bow: shoot from where the player stands. */
  private shootInPlace = false;
  private repath = 0;
  private holdMoveTimer = 0;
  private hovered: Character | null = null;
  /** Someone the player is walking up to, to talk to; and the conversation once there. */
  private talkTarget: Npc | null = null;
  /** The conversation going on. `from`: they started it, at that node; `held`: keys or the
   *  mouse were already held when it began, so they don't end it until let go. */
  private talking: { npc: Npc; talk: Talk; from?: string; held?: boolean } | null = null;
  /** What everyone remembers of the player (talk.ts), saved with the game. */
  private people = People.load();
  private dialogue!: Dialogue;
  private shopWindow!: ShopWindow;
  private bankWindow!: BankWindow;
  /** Where fish have been caught lately, per map (game clock hours): a spot fished hard goes
   *  quiet until it rests (FISH_PRESSURE). Not saved. */
  private catches = new Map<string, { x: number; y: number; at: number }[]>();
  /** Fishing grounds fished lately, per map (FishGround). Not saved. */
  private grounds = new Map<string, FishGround[]>();
  /** Water spots hidden under bridges and docks, per terrain chunk (spotsUnderDecks). */
  private deckSpots = new WeakMap<Float32Array, Uint8Array>();
  private giftWindow!: GiftWindow;
  /** What the bag held when the gift window opened, to tell what was given. */
  private giftBag: Record<string, number> | null = null;
  private almanac!: Almanac;
  private cooking!: Cooking;
  /** Food, drink, potions and spells at a keypress (hotbar.ts). */
  private hotbar!: Hotbar;
  /** Seconds until the next look round for who and what is on screen (the journal). */
  private watchTimer = 0;
  /** The journal's version when last saved, and seconds until it may be saved again. */
  private journalSaved = 0;
  private journalSaveTimer = 0;
  /** How people and creatures last looked on screen, for their pictures in the almanac:
   *  "p:<person>" or "c:<kind>/<variant>". */
  private pictures = new Map<string, SpriteSheet[]>();

  private debug = false;
  private showHelp = false;
  /** The character sheet: purse, bag, gear, skills, level (rpg.ts), shown in the panel. */
  hero = Hero.load();
  private panel!: Panel;
  private menu!: Menu;
  /** Every chest's contents, and the chest the player has open (shown in the panel). */
  private chests = Chests.load();
  private openChest: { prop: Prop; title: string; items: (Stack | null)[] } | null = null;
  private heroSaved = "";
  private heroSaveTimer = 0;
  /** Recent outfits' recoloured sheets, by look. */
  private lookSheets = new Map<string, SpriteSheet>();
  /** Layer sheets as loaded, and their recoloured copies by "layer|look". Layer sheets are
   *  small, so all are kept. */
  private layerLoads = new Map<string, Promise<{ sheet: SpriteSheet; depth: HTMLImageElement | null }>>();
  private layerSheets = new Map<string, DepthLayer>();
  /** Recent outfits' layers merged into one sheet, by outfit. */
  private mergedLayers = new Map<string, SpriteSheet>();

  private readonly ctx: CanvasRenderingContext2D;
  private dpr = 1;
  /** Who travels with the player (party.ts); their state is kept in `people`. */
  private readonly party: Party;
  /** The member whose gear and bag are open in the panel. */
  private trading: string | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** Loaded sheets: the explorer always, others for the current map's spawns (loadMap). */
    private readonly sheets: Partial<Record<SheetKey, SpriteSheet>>,
    private readonly landscape: Landscape,
    readonly world: WorldIndex,
  ) {
    this.ctx = canvas.getContext("2d")!;
    // Companions are drawn on the explorer's sheet.
    sheets.adventurer = sheets.explorer;
    loadSheet(RIDER_SHEET)
      .then((sheet) => (this.riderSheet = sheet))
      .catch(() => console.warn(`No rider sheet ${RIDER_SHEET}: riding is off (build it in sprite_generator)`));
    for (const [key, sheet] of Object.entries(sheets) as [SheetKey, SpriteSheet][]) {
      this.sheetLoads.set(key, Promise.resolve(sheet));
    }
    this.input = new Input(canvas);
    this.heroSaved = JSON.stringify(this.hero);
    const game = this;
    this.party = new Party({
      get hero() { return game.hero; },
      get people() { return game.people; },
      note: (n) => this.note(n),
      bark: (id, text) => this.bark(id, text),
      near: (id) => {
        const n = this.memberNpc(id);
        return !!n && n.c.alive && this.dist(n.c, this.player) <= TRADE_REACH;
      },
      changed: (id) => {
        const n = this.memberNpc(id);
        if (n?.kit && n.outfit) this.dress(n.c, n.kit, n.outfit);
        this.syncHero();
      },
      joined: (id) => {
        const n = this.npcs.find((x) => x.who?.id === id);
        if (n) this.toMember(n);
      },
      left: (id) => {
        const n = this.memberNpc(id);
        if (n) this.toTownsfolk(n);
        if (this.trading === id) this.trading = null;
      },
    });
    this.panel = new Panel({
      get hero() { return game.hero; },
      get player() { return game.player; },
      get explorer() { return game.player.anim.sheet; },
      note: (n) => this.note(n),
      heroChanged: () => this.syncHero(),
      dropItem: (i) => this.dropItem(i),
      placeItem: (i) => this.placeItem(i),
      moveChest: () => this.moveChest(),
      get chest() { return game.openChest && { ...game.openChest, movable: game.movable(game.openChest.prop) }; },
      get people() { return game.people; },
      chestChanged: () => this.chests.save(),
      closeChest: () => this.shutChest(),
      party: this.party,
      memberStatus: (id) => {
        const n = this.memberNpc(id);
        if (!n) return { hp: 0, maxHp: 1, alive: false, near: false };
        return { hp: n.c.hp, maxHp: n.c.maxHp, alive: n.c.alive, near: n.c.alive && this.dist(n.c, this.player) <= TRADE_REACH };
      },
      get trading() { return game.trading; },
      showBag: () => this.openBook("bag"),
      setTrading: (id) => {
        if (id) this.shutChest();
        this.trading = id;
      },
    });
    this.dialogue = new Dialogue((i) => this.answer(i), () => this.openGifts());
    this.shopWindow = new ShopWindow(() => this.closeShop());
    this.bankWindow = new BankWindow(() => this.closeShop(), () => {
      this.syncHero();
      this.saveHero();
    });
    this.giftWindow = new GiftWindow(() => this.closeGifts(), () => this.closeGifts());
    this.almanac = new Almanac({
      get hero() { return game.hero; },
      get people() { return game.people; },
      picture: (kind, variant, person) => this.picture(kind, variant, person),
      plant: (name) => this.plantArt(name),
      inParty: (id) => this.party.has(id),
      get places() { return game.world.places ?? {}; },
      island: () => (this.overworld ? { image: this.overworld, view: this.world.overworld, maps: this.world.maps } : null),
      section: (s) => this.openBook(s),
      showOnMap: (at, caption) => {
        this.openBook("map");
        this.mapFocus = { at, caption };
        this.mapLookAt(at, Math.max(this.mapView.zoom, 2.5));
      },
      cook: (key) => {
        this.openBook("cooking");
        this.cooking.fill(key);
      },
      hotbarChanged: () => this.saveHero(),
      note: (n) => this.note(n),
    });
    this.cooking = new Cooking({
      get hero() { return game.hero; },
      get people() { return game.people; },
      note: (n) => this.note(n),
      gainXp: (n) => {
        for (const note of this.hero.gainXp(n)) this.note(note);
        this.syncHero();
      },
      changed: () => {
        this.saveHero();
        this.watch();
      },
      close: () => this.closeBook(),
    });
    this.hotbar = new Hotbar({
      get hero() { return game.hero; },
      use: (i) => this.useHotbar(i, false),
      note: (n) => this.note(n),
      changed: () => this.saveHero(),
      get aiming() { return game.aiming?.index ?? null; },
      cooldown: (id) => this.spellWait[id] ?? { left: 0, of: 1 },
    });
    this.book = new Book({
      choose: (tab) => (this.book.open && this.book.tab === tab ? this.closeBook() : this.openBook(tab)),
      turnTo: (tab) => this.openBook(tab),
      close: () => this.closeBook(),
      mapClick: (x, y) => this.mapClick(x, y),
      mapZoom: (by, at) => this.mapZoom(by, at),
      mapPan: (dx, dy) => this.mapPan(dx, dy),
    }, {
      bag: this.panel.root, party: this.panel.root, almanac: this.almanac.root, quests: this.almanac.root, cooking: this.cooking.root,
    });
    this.menu = new Menu({
      slots: () => this.slots(),
      save: (slot, name) => this.saveSlot(slot, name),
      defaultName: () => this.defaultSaveName(),
      load: (slot) => this.loadSlot(slot),
      newGame: () => this.newGame(),
    });
    this.resize();
    // The canvas fills what the panel leaves; it changes with the window and the panel.
    new ResizeObserver(() => this.resize()).observe(canvas);
    const img = new Image();
    img.onload = () => (this.overworld = img);
    img.src = `${MAPS}${world.overworld.image}`;
  }

  // ------------------------------------------------------------------- maps

  /**
   * Loads a compiled map and puts the player in it: at `arrival` (metres, this map's
   * coordinates) when coming from another map, otherwise at the map's start.
   */
  async loadMap(id: string, arrival: Vec2 | null = null): Promise<void> {
    // Coming back out to the map kept when going indoors: it is used as it was left.
    const kept = this.kept?.map.data.id === id ? this.kept : null;
    const data = kept ? kept.map.data : (JSON.parse(await this.fetchMap(id)) as CompiledMap);
    this.noteWild();  // the map being left: who there is dead or hurt
    this.unborn = [];
    this.shutChest();
    // Going indoors keeps the outdoor map, built and with its ground painted, for the way
    // back out; going to another outdoor map lets it go. Interiors are quick to build anew.
    if (this.map && !this.map.data.interior && data.interior) {
      this.kept = { map: this.map, props: this.placed, terrain: this.terrain };
      const here = this.world.maps[this.map.data.id];
      this.outside = here && this.player ? { x: this.player.pos.x + here.origin[0], y: this.player.pos.y + here.origin[1] } : null;
    } else if (!data.interior) {
      this.kept = null;
      this.outside = null;
    }
    if (data.interior && !this.outside) {
      // Indoors without having come in (a game loaded there): the door leading in.
      const origins = Object.fromEntries(Object.entries(this.world.maps).map(([k, m]) => [k, m.origin])) as Record<string, [number, number]>;
      const w = worldPoint(id, [0, 0], this.world.places ?? {}, origins, 0);
      this.outside = w ? { x: w[0], y: w[1] } : null;
    }
    this.map = kept ? kept.map : new GameMap(data, buildFields(data));
    const props = kept ? kept.props : placeProps(this.map, this.landscape, data, this.saved[id] ?? {});
    // Chests the player has moved stand where they were put (before the ground is painted).
    if (!kept) {
      for (const pr of props) {
        const m = pr.id && isChest(pr) ? this.chests.movedTo(id, pr.id) : undefined;
        if (m) setDown(this.map, pr, { x: m.x, y: m.y }, m.yaw);
      }
    }
    this.placed = props;
    this.plants = new Map(props.filter((p) => p.asset.meta.decor && PLANTS[p.asset.meta.name]).map((p) => [p.index!, p]));
    this.bushes = new Map(props.filter((p) => !p.asset.meta.decor && PLANTS[p.asset.meta.name]).map((p) => [p.index!, p]));
    if (kept) {
      this.terrain = kept.terrain;
      this.terrain.resume();
      // Plants that grew back while the player was indoors come back now.
      this.regrow();
    } else {
      // Plants grown back since they were gathered are forgotten; the rest are left out of the
      // ground until they have.
      const picked = this.people.foraged[id];
      if (picked) for (const [k, until] of Object.entries(picked)) if (until <= this.people.clock) delete picked[+k];
      for (const k of Object.keys(picked ?? {})) {
        const bush = this.bushes.get(+k);
        if (bush) setState(this.map, bush, PICKED);
      }
      this.terrain = new Terrain(this.map, this.landscape.ground, props, this.landscape.shadowOpacity);
      this.terrain.hidden = (p) => this.regrowing(p);
    }
    this.props = props.filter((p) => !p.asset.meta.decor && !p.asset.meta.deck);
    this.webs = [];
    this.webbed.clear();
    this.denSpots = this.props.filter((p) => DENS[p.asset.id]).map((p) => ({
      at: this.map.nearestClear({ x: p.pos.x + yawOffset(0.6, 0, p.variant.yaw).x, y: p.pos.y + yawOffset(0.6, 0, p.variant.yaw).y }, 0.3),
      habitat: DENS[p.asset.id].habitat, room: DENS[p.asset.id].room, inside: [],
    }));
    this.mapName = data.name;
    // A door lights up at night if it is a building's (not a cave mouth's).
    const buildings = this.props.filter((p) => p.asset.meta.structure);
    this.litDoors = data.interior ? [] : data.doors
      .filter((d) => buildings.some((b) => {
        const [fw, fh] = b.asset.meta.structure!.footprint;
        return Math.hypot(d.x - b.pos.x, d.y - b.pos.y) < Math.max(fw, fh) / 2 + 1.5;
      }))
      .map((d) => ({ x: d.x - d.inX * 0.4, y: d.y - d.inY * 0.4 }));
    this.sleep = null;
    this.blankets.clear();

    const at = this.map.nearestClear(arrival ?? this.map.spawn, 0.4);
    if (!this.player) this.spawnPlayer(at);
    else {
      this.player.pos = at;
      this.playerPath = null;
      this.attackTarget = null;
      this.attackOnArrival = false;
    }
    this.doorLock = true;
    this.pendingUse = null;
    // What lies on the ground here: things set down on an outdoor map are gone after a few
    // days (someone came by); indoors they stay.
    if (!data.interior) this.chests.forgetPiles(id, this.people.clock - PILE_HOURS);
    this.piles = this.chests.pilesOn(id);
    this.pendingPickup = null;
    this.hoveredPile = null;
    this.placing = null;
    this.pendingPlace = null;
    this.work = null;
    this.pendingWork = null;
    this.treeLoads.clear();
    this.plantLoads.clear();
    this.carcasses.clear();
    this.stuck.clear();
    this.trading = null;
    this.endTalk();
    this.talkTarget = null;
    this.cam = { ...this.player.pos };
    // Wait for the ground around the player, plus a margin, before showing the map.
    const cam = worldToScreen(this.cam.x, this.cam.y);
    const w = this.canvas.width / this.scale + 256;
    const h = this.canvas.height / this.scale + 256;
    await this.terrain.ready(cam.x - w / 2, cam.y - h / 2, w, h);
    // The map shows once its ground is ready and every creature and person on it is in
    // (their sheets loaded, at once when already prefetched).
    // Party members come along; everyone else stays behind.
    for (const n of this.npcs) {
      const m = n.who && this.party.member(n.who.id);
      if (m && n.brain instanceof CompanionBrain) m.hp = n.c.alive ? n.c.hp : 0;
    }
    this.npcs = [];
    this.brains.clear();
    this.namedPacks.clear();
    this.ambushes = [];
    this.barks = [];
    this.spawnParty(at);
    const load = ++this.loads;
    this.dayPlaced = false;
    const strayKinds = Object.values(this.people.horses).filter((h) => h.map === data.id).map((h) => h.kind as SheetKey);
    const kinds = [...new Set([...spawnKinds(data), ...dayKinds(data.id), ...strayKinds])];
    const arrivals = kinds.map((kind) =>
      this.sheet(kind)
        .then(() => {
          if (load !== this.loads) return;
          this.spawnNpcs(data, kind);
          this.spawnStrays(data, kind);
          this.placePeople(kind);
        })
        .catch((err) => console.error(`${kind}:`, err)),
    );
    await Promise.all(arrivals);
    if (load !== this.loads) return;
    this.postSentries(data);
    this.dayPlaced = true;
    // Neighbours load once this map's own animals are in, so they never compete with them.
    this.prefetchNeighbours(data);
  }

  /** A compiled map's JSON, fetched once (prefetching starts it early). */
  private fetchMap(id: string): Promise<string> {
    let load = this.mapLoads.get(id);
    if (!load) {
      load = fetch(`${MAPS}${id}.json`).then((res) => {
        if (!res.ok) throw new Error(`Failed to load map ${id}`);
        return res.text();
      });
      load.catch(() => this.mapLoads.delete(id)); // a failed load is tried again next time
      this.mapLoads.set(id, load);
    }
    return load;
  }

  /** Starts loading the maps reachable from this one (through exits and doors) and the
   *  sheets their spawns need, so walking through is quick. Errors only cost the head start. */
  private prefetchNeighbours(data: CompiledMap): void {
    const next = new Set<string>();
    for (const edge of EDGES) {
      const info = data.edges[edge];
      for (const n of info.neighbours) if (info.gaps.some(([a, b]) => b >= n.from && a <= n.until)) next.add(n.to);
    }
    for (const door of data.doors) next.add(door.to);
    for (const id of next) {
      this.fetchMap(id)
        .then((text) => Promise.all(spawnKinds(JSON.parse(text) as CompiledMap).map((k) => this.sheet(k))))
        .catch((err) => console.warn(`prefetch ${id}:`, err));
    }
  }

  /** Starts the fade to the neighbouring map when the player has walked out of an exit. */
  private checkExit(): void {
    const p = this.player;
    if (this.transition || this.map.contains(p.pos.x, p.pos.y)) return;
    const exit = this.map.exitAt(p.pos.x, p.pos.y);
    const here = this.world.maps[this.map.data.id];
    const there = exit && this.world.maps[exit.to];
    if (!exit || !here || !there) return;
    // Same world position in the next map's coordinates, stepped in from its edge.
    const wx = p.pos.x + here.origin[0] - there.origin[0];
    const wy = p.pos.y + here.origin[1] - there.origin[1];
    const inset: Record<Edge, Vec2> = {
      se: { x: ARRIVE_INSET, y: 0 },
      nw: { x: -ARRIVE_INSET, y: 0 },
      sw: { x: 0, y: ARRIVE_INSET },
      ne: { x: 0, y: -ARRIVE_INSET },
    };
    const arrival = {
      x: Math.min(there.size - ARRIVE_INSET, Math.max(ARRIVE_INSET, wx + inset[exit.edge].x)),
      y: Math.min(there.size - ARRIVE_INSET, Math.max(ARRIVE_INSET, wy + inset[exit.edge].y)),
    };
    this.changeMap(exit.to, arrival);
  }

  /** Goes through a door (a building, a cave mouth, an interior's way out) when the player
   *  reaches its door point. */
  private checkDoor(): void {
    if (this.transition) return;
    const p = this.player.pos;
    const door = this.map.data.doors.find((d) => Math.hypot(p.x - d.x, p.y - d.y) < DOOR_REACH);
    if (!door) {
      this.doorLock = false;
      return;
    }
    if (this.doorLock || !this.player.alive) return;
    if (this.player.mount) {
      this.doorLock = true;
      this.note({ text: "Get down from the horse first (X)", color: "#e8e0c8" });
      return;
    }
    if (door.needs && !this.people.world.includes(door.needs)) {
      this.doorLock = true;
      this.note({ text: door.shut ?? "The way is shut", color: "#e8e0c8" });
      return;
    }
    this.changeMap(door.to, { x: door.arrive[0], y: door.arrive[1] });
  }

  /** Fades out, loads another map with the player at `arrival`, and fades in. */
  /** Fades out, loads a map (arriving at `arrival`, or its start), runs `then`, fades in. */
  private changeMap(to: string, arrival: Vec2 | null, then?: () => void): void {
    this.transition = { t: 0, phase: "out" };
    const go = async () => {
      await new Promise((r) => setTimeout(r, FADE * 1000));
      this.transition = { t: 0, phase: "loading" };
      await this.loadMap(to, arrival);
      then?.();
      this.transition = { t: 0, phase: "in" };
    };
    go().catch((err) => {
      console.error(err);
      this.transition = null;
    });
  }

  /** The door under the cursor: the ground round its door point, or the doorway drawn above
   *  it (outside, the door stands a step behind its point, into the building). The nearest. */
  private pickDoor(cssX: number, cssY: number): Door | null {
    const cam = this.camScreen();
    const sx = (cssX * this.dpr - this.canvas.width / 2) / this.scale + cam.x;
    const sy = (cssY * this.dpr - this.canvas.height / 2) / this.scale + cam.y;
    const ground = screenToWorld(sx, sy);
    const back = this.map.data.interior ? 0 : 0.5;
    let best: Door | null = null;
    let near = Infinity;
    for (const d of this.map.data.doors) {
      const on = Math.hypot(ground.x - d.x, ground.y - d.y);
      const at = worldToScreen(d.x + d.inX * back, d.y + d.inY * back);
      const up = at.y - sy;
      const inDoorway = Math.abs(sx - at.x) <= DOOR_PICK_W * PIXELS_PER_METER && up >= -0.3 * PIXELS_PER_METER && up <= DOOR_PICK_H * PIXELS_PER_METER;
      if (on > DOOR_PICK && !inDoorway) continue;
      const score = Math.min(on, Math.hypot(sx - at.x, up / 2) / PIXELS_PER_METER);
      if (score < near) {
        near = score;
        best = d;
      }
    }
    return best;
  }

  /** The prop that can be used (a gate, a chest, a bed) under the cursor, if any. */
  private pickUsable(cssX: number, cssY: number): Prop | null {
    const cam = this.camScreen();
    const sx = (cssX * this.dpr - this.canvas.width / 2) / this.scale + cam.x;
    const sy = (cssY * this.dpr - this.canvas.height / 2) / this.scale + cam.y;
    let best: Prop | null = null;
    for (const prop of this.props) {
      // A chest opens only if it is placed with an id (it holds things); other props with
      // states (a gate) change state. A plant's states (picked over) are the game's to set,
      // not the player's: clicking one forages it (jobAt).
      if (PLANTS[prop.asset.meta.name]) continue;
      if (!prop.sign && (prop.asset.meta.name === "Chest" ? !isChest(prop) : !prop.asset.meta.states && !isBed(prop))) continue;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      if (!opaqueAt(prop.asset, prop.variant, sx - at.x, sy - at.y)) continue;
      if (!best || prop.pos.x + prop.pos.y > best.pos.x + best.pos.y) best = prop;
    }
    return best;
  }

  /** Moves a prop to its next state, unless that would shut it on someone. */
  private useProp(prop: Prop): void {
    if (prop.sign) {
      this.note({ text: prop.sign, color: "#e8d8a8" });
      return;
    }
    if (isChest(prop)) {
      // Its lid opens and its contents show in the book, beside the bag, for as long as the
      // book stays open.
      if (this.openChest?.prop === prop) {
        this.shutChest();
        return;
      }
      this.shutChest();
      this.trading = null;
      this.openChest = { prop, title: prop.asset.meta.name, items: this.chests.get(this.map.data.id, prop.id!) };
      for (const st of this.openChest.items) if (st) this.people.journal.item(st.id);
      setState(this.map, prop, "open");
      this.openBook("bag");
      return;
    }
    if (prop.asset.meta.name === "Chest") return;  // furniture, with nothing in it
    if (isBed(prop)) {
      this.goToBed(prop);
      return;
    }
    const states = Object.keys(prop.asset.meta.states ?? {});
    if (!states.length || !prop.state) return;
    const before = prop.state;
    const next = states[(states.indexOf(before) + 1) % states.length];
    setState(this.map, prop, next);
    if (this.characters.some((c) => c.alive && !this.map.isClear(c.pos.x, c.pos.y, c.radius * 0.6))) {
      setState(this.map, prop, before);
      return;
    }
    if (prop.id) {
      const id = this.map.data.id;
      this.saved[id] = { ...(this.saved[id] ?? {}), [prop.id]: next };
      this.saveStates();
    }
  }

  /** Shuts the open chest, if any: its lid closes and the panel stops showing it. Chests are
   *  not saved open, so every chest starts shut. */
  private shutChest(): void {
    const open = this.openChest;
    if (!open) return;
    this.openChest = null;
    if (this.props.includes(open.prop)) setState(this.map, open.prop, "closed");
  }

  private saveStates(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.saved));
    } catch {
      // Not saved (private window or blocked storage); the change still holds this visit.
    }
  }

  private resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * this.dpr));
  }

  get characters(): Character[] {
    return [this.player, ...this.npcs.filter((n) => !n.c.hidden).map((n) => n.c)];
  }

  // ---------------------------------------------------------------- spawning

  /** A kind's sheet, fetched once and kept (the explorer's comes with the game). */
  private sheet(key: SheetKey): Promise<SpriteSheet> {
    let load = this.sheetLoads.get(key);
    if (!load) {
      load = loadSheet(SHEETS[key]).then((sheet) => (this.sheets[key] = sheet));
      load.catch(() => this.sheetLoads.delete(key));
      this.sheetLoads.set(key, load);
    }
    return load;
  }

  /** A loaded sheet in a colour variant, recoloured the first time it is asked for. */
  private sheetIn(key: SheetKey, variant: string): SpriteSheet {
    const base = this.sheets[key]!;
    if (variant === "base") return base;
    const id = `${key}/${variant}`;
    let sheet = this.variantSheets.get(id);
    if (!sheet) {
      sheet = recolour(base, variant);
      this.variantSheets.set(id, sheet);
    }
    return sheet;
  }

  private spawnPlayer(at: Vec2 = this.map.nearestClear(this.map.spawn, 0.4)): void {
    this.ridden = null;
    this.mountTarget = null;
    this.player = new Character(DEFS.explorer, this.sheets.explorer!, "player", { ...at });
    this.player.anim.facing = "se";
    // A bow needs arrows in the bag.
    this.player.mayAttack = () => {
      if (!WEAPONS[this.hero.weapon].shot || this.hero.charged || this.hero.nockable()) return true;
      if (this.noArrowsSaid > 1.5) this.note({ text: "No arrows", color: "#ff7a64" });
      this.noArrowsSaid = 0;
      this.attackTarget = null;
      return false;
    };
    this.playerOutfit = newOutfit();
    this.riderOutfit = newOutfit();
    this.arrows = [];
    this.bolts = [];
    this.bursts = [];
    this.breaths = [];
    this.flames = [];
    this.scorches = [];
    this.aiming = null;
    this.syncHero();
    this.player.hp = this.player.maxHp;
    this.hero.meals = [];
    this.hero.me = this.hero.maxMe;
    this.playerPath = null;
    this.attackTarget = null;
    this.attackOnArrival = false;
  }

  /** After a death: the player wakes in their own cottage on the shore of Grey Lake, on their feet beside
   *  the bed (HOME_BED), whole again. */
  private riseAtHome(): void {
    this.endTalk();
    // A share of the purse is gone; the bank's coin is not.
    const lost = Math.floor(this.hero.coins * DEATH_PURSE_LOSS);
    this.hero.coins -= lost;
    if (lost) this.saveHero();
    this.changeMap(HOME_BED.map, HOME_BED.at, () => {
      this.spawnPlayer(this.map.nearestClear(HOME_BED.at, 0.4));
      const bed = this.props.find((pr) => pr.id === "home_bed");
      if (bed) this.player.anim.facing = facingFor(bed.pos.x - this.player.pos.x, bed.pos.y - this.player.pos.y, "s");
      this.note({ text: "You wake in your cottage", color: "#f3ead0", big: true });
      if (lost) this.note({ text: `Your purse is ${coinText(lost)} lighter`, color: "#ff7a64" });
    });
  }

  /** The nearest water a body can stand in (a swamp pool, a lake's shallows), within
   *  POOL_REACH metres of a point; the point itself if there is none. */
  private poolNear(p: Vec2): Vec2 {
    for (let ring = 0; ring <= POOL_REACH; ring += 0.5) {
      const steps = ring === 0 ? 1 : Math.max(8, Math.round(ring * 6));
      for (let a = 0; a < steps; a++) {
        const q = { x: p.x + Math.cos((a / steps) * Math.PI * 2) * ring, y: p.y + Math.sin((a / steps) * Math.PI * 2) * ring };
        if (this.map.contains(q.x, q.y) && this.map.depthAt(q.x, q.y) > POOL_DEPTH + 0.05 && this.map.isClear(q.x, q.y, 0.5)) return q;
      }
    }
    return p;
  }

  /** The map's spawn groups of one kind, each spread around its point. */
  private spawnNpcs(data: CompiledMap, kind: SheetKey): void {
    for (const [gi, g] of data.spawns.entries()) {
      if (g.kind !== kind) continue;
      // Some come only once the world has moved on (a quest finished): `after`, a world flag.
      if (g.after && !this.people.world.includes(g.after)) continue;
      const key = g.kind as SheetKey;
      // Each animal takes one of its sheet's colour variants at random, unless the spawn
      // names one (variant = "black").
      const names = variantNames(this.sheets[key]!);
      if (g.variant && !names.includes(g.variant)) console.warn(`${data.id}: ${key} has no variant ${g.variant}`);
      const near = this.map.nearestClear({ x: g.at[0], y: g.at[1] }, 0.5);
      // A lurker lies in wait in the water: its home is the nearest pool (defs.ts, lurks).
      const lurks = !!DEFS[key].lurks;
      const centre = lurks ? this.poolNear(near) : near;
      let den = g.den ? this.denMouth(g.den) : null;
      if (den && !this.map.findPath(den, centre, DEFS[key].radius)) {
        console.warn(`${data.id}: ${key}'s den ${g.den} cannot be walked to from its spawn`);
        den = centre;
      }
      // A group of monsters runs as a pack; spawns that name the same pack run as one (a
      // chief and its band).
      let pack: Pack | undefined;
      if (!DEFS[key].animal && g.pack) {
        pack = this.namedPacks.get(g.pack);
        if (!pack) this.namedPacks.set(g.pack, (pack = { goal: null, timer: 0, owner: null, prey: null, members: [] }));
      } else if (!DEFS[key].animal && g.count > 1) pack = { goal: null, timer: 0, owner: null, prey: null, members: [] };
      const hours = g.active || g.vanishes ? { active: g.active, vanishes: g.vanishes } : undefined;
      const lair = this.spinWebs(data, gi, key, centre) ?? undefined;
      for (let i = 0; i < g.count; i++) {
        // Townsfolk are someone: a named person, or a nameless one remembered by where they
        // were spawned. The dead stay dead.
        const who = personFor(key, `${data.id}/${gi}.${i}`, g.person);
        if (who && this.people.all[who.id]?.dead) continue;
        if (who && this.party.has(who.id)) continue;  // already here, with the player
        let home = centre;
        for (let tries = 0; tries < 20 && g.spread > 0; tries++) {
          const p = {
            x: centre.x + (this.rng() - 0.5) * 2 * g.spread,
            y: centre.y + (this.rng() - 0.5) * 2 * g.spread,
          };
          if (this.map.isClear(p.x, p.y, 0.5) && (!lurks || this.map.depthAt(p.x, p.y) > POOL_DEPTH)) {
            home = p;
            break;
          }
        }
        const variant = g.variant && names.includes(g.variant) ? g.variant : names[Math.floor(this.rng() * names.length)];
        // A wild one killed less than a day ago is not back yet; one left hurt is still hurt,
        // less what it has mended since.
        const slot = who ? undefined : `${gi}.${i}`;
        // A riding horse left elsewhere (or here, or ridden) is not at its spawn; one away a
        // day has come home.
        const horse = slot && SADDLED.includes(key) ? `${data.id}/${slot}` : undefined;
        if (horse && this.people.horses[horse]) {
          if (this.ridden?.horse === horse || !this.strayHome(this.people.horses[horse])) continue;
          delete this.people.horses[horse];
        }
        const rec = slot ? this.people.wild[data.id]?.[slot] : undefined;
        if (slot && rec?.dead !== undefined) {
          const due = rec.dead + respawnHours(key);
          if (this.people.clock < due) {
            this.unborn.push({ key, home, variant, keep: { wander: g.wander, acts: g.acts }, hours, den, pack, lair, slot, due });
            continue;
          }
          delete this.people.wild[data.id][slot];
        }
        const npc = this.makeNpc(key, home, variant, who);
        npc.c.pos = { ...home };
        npc.keep = { wander: g.wander, acts: g.acts };
        npc.hours = hours;
        npc.den = den;
        npc.pack = pack;
        npc.lair = lair;
        npc.slot = slot;
        if (horse) {
          npc.horse = horse;
          npc.stable = { ...home };
        }
        if (slot && rec?.hp !== undefined) {
          const def = DEFS[key];
          const hours = Math.max(0, this.people.clock - (rec.at ?? this.people.clock));
          const mended = def.unmending ? 0 : (def.regen ? Infinity : npc.c.maxHp * WILD_MEND * hours);
          npc.c.hp = Math.max(1, Math.min(npc.c.maxHp, Math.round(rec.hp + mended)));
          if (npc.c.hp >= npc.c.maxHp) delete this.people.wild[data.id][slot];
        }
        this.wildHabits(npc);
        this.npcs.push(npc);
      }
    }
  }

  /** A spinning spider's spawn group (defs.ts, spins), outdoors: its lair (a rock den near
   *  where it was put) and its webs about it, laid the same way each visit. Returns the lair's
   *  mouth, or null for kinds that do not spin. */
  private spinWebs(data: CompiledMap, gi: number, key: SheetKey, centre: Vec2): Vec2 | null {
    const spins = DEFS[key].spins;
    if (!spins || data.interior) return null;
    if (this.webbed.has(gi)) return this.webbed.get(gi)!;
    const den = this.landscape.assets[LAIR_ASSET];
    const web = this.landscape.assets[WEB_ASSET];
    if (!den || !web) {
      this.webbed.set(gi, null);
      return null;
    }
    // Seeded by the map and the group, so the webs lie where they lay last time.
    let seed = (data.seed ^ Math.imul(gi + 1, 0x9e3779b1)) >>> 0;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const pick = (a: typeof den) => {
      const vs = baseVariants(a.meta);
      return a.meta.variants[vs[Math.floor(rand() * vs.length)]];
    };
    const at = this.map.nearestClear(centre, 0.8);
    const dv = pick(den);
    this.props.push({ asset: den, variant: dv, pos: at, alpha: 1 });
    const out = yawOffset(0.7, 0, dv.yaw);
    const mouth = this.map.nearestClear({ x: at.x + out.x, y: at.y + out.y }, DEFS[key].radius);
    this.webbed.set(gi, mouth);
    const laid: Vec2[] = [at];
    for (let k = 0; k < spins.webs; k++) {
      for (let tries = 0; tries < 16; tries++) {
        const a = rand() * Math.PI * 2;
        const d = 2.5 + rand() * (spins.reach - 2.5);
        const p = { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d };
        if (!this.map.contains(p.x, p.y) || !this.map.isClear(p.x, p.y, 0.6) || this.map.depthAt(p.x, p.y) > 0.05) continue;
        if (laid.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 2.4)) continue;
        laid.push(p);
        const v = pick(web);
        this.webs.push({ prop: { asset: web, variant: v, pos: p, alpha: 1, state: web.meta.default_state }, r: 0.85, lair: mouth, torn: 0, holding: null });
        break;
      }
    }
    return mouth;
  }

  /** Spiders and their kin walk their own webs. */
  private spiderKin(c: Character): boolean {
    return c.def.sheet === "spider" || c.def.kin === "spider" || !!c.def.spins;
  }

  /** Each frame: whole webs catch whoever walks into them (and rouse the spiders of their
   *  lair if it is the player's side); a hold runs out with the web torn; torn webs are spun
   *  again in time while a spider of their lair lives. */
  private updateWebs(dt: number): void {
    for (const w of this.webs) {
      if (w.torn > 0) {
        w.torn -= dt;
        if (w.torn <= 0) {
          const spinner = this.npcs.some((n) => n.lair && n.c.alive && Math.hypot(n.lair.x - w.lair.x, n.lair.y - w.lair.y) < 0.1);
          if (spinner && !this.onScreen(w.prop.pos)) setState(this.map, w.prop, "whole");
          else w.torn = 10;
        }
        continue;
      }
      if (w.holding) {
        const c = w.holding;
        if (!c.alive || c.rooted <= 0) this.tearWeb(w, c.alive ? "Tore free" : null);
        continue;
      }
      for (const c of this.characters) {
        if (!c.alive || c.hidden || c.flying || c.def.floats || this.spiderKin(c) || c.mount) continue;
        if (this.webs.some((o) => o.holding === c)) continue;
        if (Math.hypot(c.pos.x - w.prop.pos.x, c.pos.y - w.prop.pos.y) > w.r * WEB_CATCH + c.radius * 0.5) continue;
        // Gear against being seized: the web tears as it is walked into.
        if (c.faction === "player" && this.kitOf(c)?.charm.ward?.grab && this.shrugs(c, "grab")) {
          this.tearWeb(w, null);
          continue;
        }
        w.holding = c;
        c.rooted = Math.max(c.rooted, WEB_HOLD);
        this.floaters.push({ pos: { ...c.pos }, text: "Caught in a web", color: "#e8e6dc", t: 0, big: false });
        if (c.faction === "player") {
          for (const n of this.npcs) {
            if (n.lair && n.brain instanceof Brain && Math.hypot(n.lair.x - w.lair.x, n.lair.y - w.lair.y) < 0.1) n.brain.rouse();
          }
          if (c === this.player && this.playerPath) this.playerPath = null;
        }
        break;
      }
    }
  }

  /** A web torn (cut, burned, or broken out of): whoever it held goes free. */
  private tearWeb(w: Web, text: string | null): void {
    if (w.torn > 0) return;
    const c = w.holding;
    w.holding = null;
    if (c) c.cure("root");
    w.torn = WEB_RESPIN;
    setState(this.map, w.prop, "torn");
    if (text) this.floaters.push({ pos: { ...w.prop.pos }, text, color: "#e8e6dc", t: 0, big: false });
  }

  /** A blade swung (`att`'s): it cuts the whole webs in front of it, and the one it is caught in. */
  private cutWebs(att: Character): void {
    const reach = att.attack.range + att.radius;
    const at = { x: att.pos.x + att.aimDir.x * reach * 0.8, y: att.pos.y + att.aimDir.y * reach * 0.8 };
    for (const w of this.webs) {
      if (w.torn > 0) continue;
      if (w.holding === att || Math.hypot(at.x - w.prop.pos.x, at.y - w.prop.pos.y) < w.r + 0.3) this.tearWeb(w, "Cut");
    }
  }

  /** Fire or a magic burst at `pos`: the webs within `r` burn away. */
  private burnWebs(pos: Vec2, r: number, kind: DamageKind | undefined): void {
    if (kind !== "fire" && kind !== "magic") return;
    for (const w of this.webs) {
      if (w.torn <= 0 && Math.hypot(pos.x - w.prop.pos.x, pos.y - w.prop.pos.y) < r + w.r) this.tearWeb(w, kind === "fire" ? "Burned" : "Blasted");
    }
  }

  private drawWebs(cam: Vec2): void {
    for (const w of this.webs) this.drawProp(w.prop, cam);
  }

  /** Posts each ambush's sentry at its spot, unless the ambush was beaten less than a day ago. */
  private postSentries(data: CompiledMap): void {
    const wild = this.people.wild[data.id];
    for (const def of data.ambushes ?? []) {
      const key = ambushKey(def.id);
      const beaten = wild?.[key]?.dead;
      if (beaten !== undefined && this.people.clock < beaten + RESPAWN_HOURS) continue;
      if (wild) delete wild[key];
      const at = this.spotPoint(def.at);
      if (!at || !(def.sentry in DEFS)) continue;
      const pack: Pack = { goal: null, timer: 0, owner: null, prey: null, members: [], band: true };
      const sentry = this.makeNpc(def.sentry as SheetKey, at);
      sentry.c.pos = { ...at };
      sentry.pack = pack;
      this.wildHabits(sentry);
      this.npcs.push(sentry);
      this.ambushes.push({ def, sentry, band: [], sprung: false, pack });
    }
  }

  /** Each frame: an ambush whose sentry has seen the player (or been struck, even to death)
   *  is sprung; one whose sentry and band are all dead is remembered as beaten. */
  private watchAmbushes(): void {
    for (const run of this.ambushes) {
      const brain = run.sentry.brain;
      if (!run.sprung && brain instanceof Brain && brain.mode === "chase") this.springAmbush(run);
      if (run.sprung && !run.sentry.c.alive && run.band.every((n) => !n.c.alive)) {
        (this.people.wild[this.map.data.id] ??= {})[ambushKey(run.def.id)] = { dead: this.people.clock };
        run.band = [];
        run.sprung = false;
        this.ambushes = this.ambushes.filter((r) => r !== run);
        return;
      }
    }
  }

  /** The ambush's foes come out of its cave mouths, in turn, and go for the player at once as
   *  one band (ai.ts, Pack.band), coming at them from every side. */
  private springAmbush(run: AmbushRun): void {
    run.sprung = true;
    const mouths: Vec2[] = [];
    for (const id of run.def.from) {
      const prop = this.props.find((p) => p.id === id);
      const door = prop ? doorPoints(prop.asset, prop.variant, prop.pos)[0] : undefined;
      if (door) mouths.push({ x: door.x - door.in.x * AMBUSH_MOUTH, y: door.y - door.in.y * AMBUSH_MOUTH });
    }
    const home = this.spotPoint(run.def.at) ?? run.sentry.home;
    if (!mouths.length) mouths.push(home);
    let i = 0;
    for (const f of run.def.foes) {
      const key = f.kind as SheetKey;
      if (!DEFS[key]) continue;
      for (let k = 0; k < f.count; k++, i++) {
        const mouth = mouths[i % mouths.length];
        const at = this.map.nearestClear({ x: mouth.x + (this.rng() - 0.5) * 1.2, y: mouth.y + (this.rng() - 0.5) * 1.2 }, DEFS[key].radius);
        const npc = this.makeNpc(key, home);
        npc.c.pos = at;
        npc.pack = run.pack;
        this.wildHabits(npc);
        npc.brain.provoke(this.player);
        this.npcs.push(npc);
        run.band.push(npc);
      }
    }
    this.note({ text: "An ambush!", color: "#ff8a6a", big: true });
  }

  /** Whether a riding horse left away has been gone long enough to be home. */
  private strayHome(h: HorseState): boolean {
    return this.people.clock - h.left >= STRAY_HOME;
  }

  /** The habits a horse left away has: standing about where it was left, then wandering. */
  private strayKeep(h: HorseState, acts?: string[]): AnimalBrain["keep"] {
    return { wander: this.people.clock - h.left >= STRAY_WANDER ? STRAY_RANGE : STRAY_STAND, acts };
  }

  /** Riding horses left on this map (People.horses), where they were left, as hurt as they
   *  were. One a day gone has gone home instead (spawnNpcs puts it back at its spawn). */
  private spawnStrays(data: CompiledMap, kind: SheetKey): void {
    for (const [id, h] of Object.entries(this.people.horses)) {
      if (h.map !== data.id || h.kind !== kind || this.ridden?.horse === id) continue;
      if (this.npcs.some((n) => n.horse === id)) continue;
      if (this.strayHome(h)) {
        delete this.people.horses[id];
        continue;
      }
      const at = this.map.nearestClear({ x: h.x, y: h.y }, DEFS[kind].radius);
      const variant = variantNames(this.sheets[kind]!).includes(h.variant) ? h.variant : "base";
      const npc = this.makeNpc(kind, at, variant);
      npc.c.pos = { ...at };
      npc.horse = id;
      npc.stable = { x: h.home[0], y: h.home[1] };
      const homeMap = id.slice(0, id.lastIndexOf("/"));
      if (homeMap === data.id) npc.slot = id.slice(homeMap.length + 1);
      if (h.hp !== undefined) npc.c.hp = Math.max(1, Math.min(npc.c.maxHp, h.hp));
      npc.keep = this.strayKeep(h);
      this.wildHabits(npc);
      this.npcs.push(npc);
    }
  }

  /** Notes where the riding horses away from home are now (a ridden one is where its rider
   *  is), and forgets one killed (its spawn comes back a day later, like any wild one's). */
  private noteHorses(): void {
    const here = this.map.data.id;
    const ridden = this.ridden;
    if (ridden?.horse) {
      const h = this.people.horses[ridden.horse];
      if (h) {
        const at = this.map.nearestClear(this.player.pos, ridden.c.radius);
        Object.assign(h, { map: here, x: at.x, y: at.y, left: this.people.clock });
      }
    }
    for (const n of this.npcs) {
      const h = n.horse ? this.people.horses[n.horse] : undefined;
      if (!h || h.map !== here) continue;
      if (!n.c.alive) {
        delete this.people.horses[n.horse!];
        const homeMap = n.horse!.slice(0, n.horse!.lastIndexOf("/"));
        if (homeMap !== here) {
          const slot = n.horse!.slice(homeMap.length + 1);
          (this.people.wild[homeMap] ??= {})[slot] = { dead: this.people.clock };
        }
        continue;
      }
      h.x = n.c.pos.x;
      h.y = n.c.pos.y;
      h.hp = n.c.hp < n.c.maxHp ? n.c.hp : undefined;
    }
  }

  /** Horses left about this map: one left a while starts to wander; one a day gone heads for
   *  its spawn if that is on this map (otherwise it is home once the player leaves). */
  private tendHorses(): void {
    const here = this.map.data.id;
    for (const n of this.npcs) {
      const h = n.horse ? this.people.horses[n.horse] : undefined;
      if (!h || h.map !== here || !n.c.alive || !(n.brain instanceof AnimalBrain)) continue;
      const brain = n.brain;
      if (this.strayHome(h)) {
        if (!n.horse!.startsWith(`${here}/`) || !n.stable) continue;
        delete this.people.horses[n.horse!];
        n.slot = n.horse!.slice(here.length + 1);
        n.home = { ...n.stable };
        brain.home = { ...n.stable };
        brain.keep = n.keep = this.spawnKeep(n.slot);
        continue;
      }
      const keep = this.strayKeep(h, brain.keep.acts);
      if (keep.wander !== brain.keep.wander) brain.keep = n.keep = keep;
    }
  }

  /** A spawn slot's own habits on this map ("<group>.<index>"). */
  private spawnKeep(slot: string): AnimalBrain["keep"] {
    const g = this.map.data.spawns[+slot.split(".")[0]];
    return g ? { wander: g.wander, acts: g.acts } : {};
  }

  /** Where a den spot's creatures go in and come out: in front of a burrow's mouth (which
   *  faces the prop's yaw), or the spot itself. */
  private denMouth(spot: string): Vec2 | null {
    const at = this.map.data.spots[spot];
    if (!at) return null;
    const prop = this.props.find((p) => p.id === spot);
    const out = prop ? yawOffset(0.8, 0, prop.variant.yaw) : { x: 0, y: 0 };
    return this.map.nearestClear({ x: at[0] + out.x, y: at[1] + out.y }, 0.3);
  }

  /** Gives a wild creature its spawn's habits, den and pack, and puts it in its den if it
   *  is out of its hours. */
  private wildHabits(npc: Npc): void {
    const b = npc.brain;
    if (b instanceof AnimalBrain) {
      if (npc.keep) b.keep = npc.keep;
      b.den = npc.den ?? null;
      b.settle();
    } else if (b instanceof Brain) {
      if (npc.hours) b.hours = npc.hours;
      b.pack = npc.pack ?? null;
      if (b.pack?.members) b.pack.members = [...b.pack.members.filter((m) => m.self.alive), b];
      if (npc.lair) {
        b.lair = { ...npc.lair };
        b.settle();
      }
    }
  }

  private makeNpc(key: SheetKey, home: Vec2, variant = "base", who: Npc["who"] = null): Npc {
    const def = DEFS[key];
    const c = new Character(def, this.sheetIn(key, variant), def.animal ? "neutral" : "monster", { ...home });
    const brain: NpcBrain = def.animal ? new AnimalBrain(c, home, this.rng) : new Brain(c, home, this.rng);
    if (!who) brain.wild = this.wild;
    this.brains.set(c, brain);
    const npc: Npc = { c, brain, key, home, variant, who };
    // Someone who can join the party is drawn on the explorer's sheet in their own gear.
    if (who?.def.companion) {
      npc.kit = this.party.kit(who.id);
      npc.outfit = newOutfit();
      c.maxHp = npc.kit.maxHp;
      c.hp = c.maxHp;
      this.dress(c, npc.kit, npc.outfit);
    }
    return npc;
  }

  // ---------------------------------------------------------------- the party

  private dist(a: Character, b: Character): number {
    return Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
  }

  /** A party member's character on this map. */
  private memberNpc(id: string): Npc | undefined {
    return this.npcs.find((n) => n.who?.id === id && n.brain instanceof CompanionBrain);
  }

  private get members(): Npc[] {
    return this.npcs.filter((n) => n.brain instanceof CompanionBrain && !n.summoned);
  }

  /** Creatures fighting at the player's side by a spell (summoned or befriended). */
  private get allies(): Npc[] {
    return this.npcs.filter((n) => n.summoned);
  }

  /** The party, arriving with the player: a step or two behind them, at the HP they had. */
  private spawnParty(at: Vec2): void {
    this.party.members.forEach((m, i) => {
      const def = PEOPLE[m.id];
      if (!def?.companion) return;
      const a = Math.PI * 0.75 + i * 0.9;
      const spot = this.map.nearestClear({ x: at.x + Math.cos(a) * 1.2, y: at.y + Math.sin(a) * 1.2 }, 0.4);
      const npc = this.makeNpc("adventurer", spot, "base", { id: m.id, def });
      if (m.hp !== undefined) npc.c.hp = m.hp > 0 ? Math.min(m.hp, npc.c.maxHp) : Math.round(npc.c.maxHp * 0.3);
      this.toMember(npc);
      this.npcs.push(npc);
    });
  }

  /** Someone joins: they follow and fight with the player. */
  private toMember(n: Npc): void {
    if (n.seat) this.standUp(n);
    const old = n.brain;
    const slot = this.members.length;
    const brain = new CompanionBrain(n.c, slot, {
      foes: () => this.foes(),
      focus: () => this.attackTarget,
      ranged: () => !!n.kit?.shoots,
    });
    if (listens(old)) brain.listening = old.listening;
    n.brain = brain;
    this.brains.set(n.c, brain);
    n.c.faction = "player";
    n.leaving = undefined;
  }

  /** Someone leaves the party: back to their own business. In the map they live in they go
   *  home; anywhere else they walk off and are gone, to be found at home again. */
  private toTownsfolk(n: Npc): void {
    const old = n.brain;
    const id = n.who!.id;
    if (keepsDays(n.who!.def)) {
      // Back to their day: the next look at the clock sends them to where it has them.
      const brain = new AnimalBrain(n.c, { ...n.c.pos }, this.rng);
      if (old instanceof CompanionBrain && old.listening) brain.listening = old.listening;
      n.brain = brain;
      n.home = { ...n.c.pos };
      n.day = { stop: null, out: false };
      this.brains.set(n.c, brain);
      n.c.faction = "neutral";
      n.c.crouched = false;
      if (!n.c.alive) {
        n.c.alive = true;
        n.c.hp = Math.round(n.c.maxHp * 0.3);
        n.c.deadTime = 0;
        n.c.anim.set("idle");
      }
      n.leaving = undefined;
      this.members.forEach((m, i) => ((m.brain as CompanionBrain).slot = i));
      this.dayTimer = 0;
      return;
    }
    const spawn = this.map.data.spawns.find((g) => g.person === id);
    const home = spawn ? this.map.nearestClear({ x: spawn.at[0], y: spawn.at[1] }, 0.5) : this.awayFromPlayer(n.c);
    const brain = new AnimalBrain(n.c, home, this.rng);
    brain.keep = spawn ? { wander: spawn.wander, acts: spawn.acts } : { wander: 0.5 };
    if (old instanceof CompanionBrain && old.listening) brain.listening = old.listening;
    n.brain = brain;
    n.home = home;
    this.brains.set(n.c, brain);
    n.c.faction = "neutral";
    n.c.crouched = false;
    if (!n.c.alive) {
      n.c.alive = true;
      n.c.hp = Math.round(n.c.maxHp * 0.3);
      n.c.deadTime = 0;
      n.c.anim.set("idle");
    }
    n.leaving = spawn ? undefined : 12;
    // The rest of the party closes up.
    this.members.forEach((m, i) => ((m.brain as CompanionBrain).slot = i));
  }

  /** A clear point some way from the player, for someone walking off. */
  private awayFromPlayer(c: Character): Vec2 {
    const dx = c.pos.x - this.player.pos.x;
    const dy = c.pos.y - this.player.pos.y;
    const d = Math.hypot(dx, dy) || 1;
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4, Math.PI]) {
      const a = Math.atan2(dy / d, dx / d) + turn;
      const p = { x: c.pos.x + Math.cos(a) * 14, y: c.pos.y + Math.sin(a) * 14 };
      if (this.map.contains(p.x, p.y) && this.map.isClear(p.x, p.y, c.radius) && this.map.findPath(c.pos, p, c.radius)) return p;
    }
    return { ...c.pos };
  }

  /** Living characters hostile to the party: monsters, and animals fighting back. */
  private foes(): Character[] {
    return this.npcs
      .filter((n) => n.c.alive && !(n.c.flying && !n.c.def.flyer) && !n.c.hidden && (n.c.faction === "monster"
        || (n.brain instanceof AnimalBrain && n.brain.mode === "fight" && (!n.brain.foe || n.brain.foe.faction === "player"))))
      .map((n) => n.c);
  }

  /** Whom a monster goes for: the nearest of the player and the party (the player a little
   *  before others). */
  private quarry(c: Character): Character {
    let best = this.player;
    let bestD = this.player.alive ? this.dist(c, this.player) - 0.5 : Infinity;
    for (const m of [...this.members, ...this.allies]) {
      if (!m.c.alive) continue;
      const d = this.dist(c, m.c);
      if (d < bestD) {
        bestD = d;
        best = m.c;
      }
    }
    return best;
  }

  /** The kit a character fights with: the player's, or a companion's. */
  private kitOf(c: Character): Hero | null {
    if (c === this.player) return this.hero;
    return this.npcOf(c)?.kit ?? null;
  }

  /** A line over a member's head (or the player's, if they are not on this map). */
  private bark(id: string, text: string): void {
    const n = this.npcs.find((x) => x.who?.id === id);
    if (!n) {
      this.note({ text: `${PEOPLE[id]?.name ?? id}: ${text}`, color: "#e8e0c8" });
      return;
    }
    this.barks = this.barks.filter((b) => b.c !== n.c);
    this.barks.push({ c: n.c, text, t: 0 });
  }

  /** Members heal out of a fight, eat and drink from their bags when hurt, get up after
   *  being cut down, and catch up when lost. Those who have left walk off and are gone. */
  private updateMembers(dt: number): void {
    const foes = this.foes();
    const p = this.player;
    for (const n of this.npcs) {
      const c = n.c;
      if (n.leaving !== undefined) {
        n.leaving -= dt;
        if (n.leaving <= 0 || (this.dist(c, p) > 12 && n.leaving < 8)) n.leaving = 0;
        continue;
      }
      if (!(n.brain instanceof CompanionBrain) || !n.kit) continue;
      const kit = n.kit;
      c.maxHp = kit.maxHp;
      const m = this.party.member(n.who!.id);
      if (!c.alive) {
        n.downed = (n.downed ?? 0) + dt;
        c.deadTime = Math.min(c.deadTime, 9);  // lies there, but does not fade away
        const threat = foes.some((f) => this.dist(f, c) < DOWN_FOE);
        if (n.downed > DOWN_TIME && !threat) {
          c.alive = true;
          c.hp = Math.round(c.maxHp * 0.3);
          c.deadTime = 0;
          c.anim.set("idle");
          n.downed = 0;
          this.party.bark(n.who!.id, "up");
        }
        if (m) m.hp = 0;
        continue;
      }
      // No healing by itself: what they have eaten mends them, and a night's sleep.
      // A filth fever stops all mending.
      if (!c.ailments.fever) c.hp = Math.min(c.maxHp, c.hp + (kit.mealRegen + kit.boonRegen) * dt);
      kit.tickMeals(dt);
      n.eat = Math.max(0, (n.eat ?? 0) - dt);
      const fighting = c.sinceCombat < 4;
      const due = c.hp + kit.mealLeft;  // what they will be at once their meals have mended them
      const low = fighting ? c.hp < c.maxHp * 0.35 : due < c.maxHp * 0.6 && c.sinceCombat > 8;
      // Poisoned or bleeding, they reach for a cure if they carry one.
      const cure = n.eat <= 0 ? kit.bag.findIndex((st) => !!st && (ITEMS[st.id]?.cures ?? []).some((a) => c.ailments[a])) : -1;
      if (cure >= 0) {
        const r = kit.consume(cure, c.hp, c.ailing);
        c.hp = r.hp;
        c.cure(...r.cured);
        n.eat = 3;
      } else if (low && n.eat <= 0) {
        const i = pickProvision(kit.bag, fighting ? c.hp : due, c.maxHp, fighting);
        if (i !== null) {
          const item = ITEMS[kit.bag[i]!.id];
          const r = kit.consume(i, c.hp);
          c.hp = r.hp;
          n.eat = fighting ? 3 : 10;
          if (sortOf(item) === "potion" || sortOf(item) === "mug") this.party.bark(n.who!.id, "drink", { item: item.name });
        }
      }
      if (m) m.hp = c.hp;
      if (this.dist(c, p) > LOST && p.alive) {
        c.pos = this.map.nearestClear({ x: p.pos.x - p.aimDir.x * 1.5, y: p.pos.y - p.aimDir.y * 1.5 }, 0.4);
      }
    }
    this.npcs = this.npcs.filter((n) => n.leaving !== 0);
    // The open kit closes when its owner is gone or far off.
    const t = this.trading && this.memberNpc(this.trading);
    if (this.trading && (!t || this.dist(t.c, p) > TRADE_LEAVE)) this.trading = null;
    this.barks = this.barks.filter((b) => (b.t += dt) < BARK_TIME && this.npcs.some((n) => n.c === b.c));
  }

  // ------------------------------------------------------------ World impl

  moveBody(c: Character, dx: number, dy: number): void {
    const r = c.radius;
    const nx = c.pos.x + dx;
    const ny = c.pos.y + dy;
    // Only the player may step out through an exit.
    if (c !== this.player && !this.map.contains(nx, ny)) return;
    // A flying bird passes over everything.
    if (c.flying) {
      c.pos = { x: nx, y: ny };
      return;
    }
    // Try the full move, then slide along each axis. Swimmers may go into deep water, and
    // floaters drift over it.
    const swim = !!c.def.animal?.swims || !!c.def.floats;
    if (this.map.isClear(nx, ny, r, true, swim)) c.pos = { x: nx, y: ny };
    else if (this.map.isClear(nx, c.pos.y, r, true, swim)) c.pos = { x: nx, y: c.pos.y };
    else if (this.map.isClear(c.pos.x, ny, r, true, swim)) c.pos = { x: c.pos.x, y: ny };
  }

  waterDepth(p: Vec2): number {
    if (!this.map.contains(p.x, p.y) || this.map.onDeck(p.x, p.y)) return 0;
    return this.map.depthAt(p.x, p.y);
  }

  groundSpeed(p: Vec2): number {
    return this.map.contains(p.x, p.y) ? this.map.speedAt(p.x, p.y) : 1;
  }

  /** Called on an attack animation's hit frame: everyone in the cone takes damage, or with a
   *  bow an arrow is loosed along the aim. */
  resolveAttack(att: Character): void {
    const a = att.attack;
    const kit = this.kitOf(att);
    // Chopping a tree: the axe bites wood, not whoever is by.
    if (att === this.player && this.work?.kind === "chop") return;
    if (kit) {
      // A charged staff or wand looses its spell, while it has a charge.
      const charged = kit.charged;
      if (charged && kit.useCharge()) {
        const e = SPELLS[charged.spell].effect;
        if (e.kind === "bolt") {
          // A volley fans out about the aim, as the spell does.
          const aim = Math.atan2(att.aimDir.y, att.aimDir.x);
          const n = e.count ?? 1;
          for (let i = 0; i < n; i++) {
            const t = aim + (((i - (n - 1) / 2) * (e.spread ?? 0)) * Math.PI) / 180;
            this.launchBolt(att, { x: Math.cos(t), y: Math.sin(t) }, e, charged.power ?? 1, spellKind(charged.spell));
          }
        }
        att.sinceCombat = 0;
        const name = ITEMS[kit.worn.main!].name;
        if (att === this.player && kit.chargesLeft(kit.worn.main!) === 0) this.note({ text: `The ${name} is spent`, color: "#c9b994" });
        return;
      }
      const shot = WEAPONS[kit.weapon].shot;
      if (shot) {
        // The player looses an arrow from the bag (a companion's quiver never runs dry): what
        // it adds to the bow's harm, what it harms by, and what it may leave.
        let ammo: string | undefined;
        if (att === this.player) {
          ammo = this.hero.nock() ?? undefined;
          if (!ammo) return;
          this.practiseWeapon("air");
          this.saveHero();
        }
        const am = ammo ? ITEMS[ammo].ammo : undefined;
        const plus = am?.damage ?? 0;
        this.arrows.push({
          pos: { x: att.pos.x + att.aimDir.x * 0.4, y: att.pos.y + att.aimDir.y * 0.4 },
          dir: { ...att.aimDir }, speed: shot.speed, left: shot.range, from: att, knockback: a.knockback,
          kind: am?.kind ?? WEAPONS[kit.weapon].kind, inflicts: am?.inflicts ?? a.inflicts,
          damage: plus ? [a.damage[0] + plus, a.damage[1] + plus] : undefined, ammo,
        });
        att.sinceCombat = 0;
        return;
      }
    }
    // A breath of fire (a dragon's): the cone runs on for its seconds (updateBreaths).
    if (!kit && a.breath) {
      this.breaths = this.breaths.filter((b) => b.from !== att);
      this.breaths.push({ from: att, attack: a, t: 0, tick: 0, dir: { ...att.aimDir } });
      att.sinceCombat = 0;
      return;
    }
    // A monster's spell (a goblin shaman's), on its cast's hit frame.
    if (!kit && att.casting) {
      this.monsterCast(att);
      return;
    }
    // A monster's bow (a goblin archer), or a boulder thrown: along its aim.
    if (!kit && a.shot) {
      this.arrows.push({
        pos: { x: att.pos.x + att.aimDir.x * 0.4, y: att.pos.y + att.aimDir.y * 0.4 },
        dir: { ...att.aimDir }, speed: a.shot.speed, left: a.shot.range, from: att, knockback: a.knockback,
        kind: a.kind ?? "pierce", inflicts: a.inflicts, damage: a.damage, missile: a.missile,
      });
      att.sinceCombat = 0;
      return;
    }
    if (kit && WEAPONS[kit.weapon].kind === "cut") this.cutWebs(att);
    const victims = this.meleeVictims(att, att === this.player ? this.lunge(att) : this.pounce(att));
    for (const c of victims) this.hit(att, c, a);
    if (victims.includes(this.player)) {
      if (a.leap) this.people.journal.saw(att.def.sheet, a.state === "swoop" ? "swoop" : "pounce");
      if (a.pull) this.people.journal.saw(att.def.sheet, "pull");
      if (att.def.strikes) this.people.journal.saw(att.def.sheet, "strike");
      if (a === att.def.flyer?.landing) this.people.journal.saw(att.def.sheet, "slam");
    }
    if (att === this.player && !victims.length) this.practiseWeapon("air");
  }

  /** A monster's spell takes effect (Character.casting): a bolt at its foe, or healing on
   *  the one of its band it chose. */
  private monsterCast(att: Character): void {
    const { spell, on } = att.casting!;
    att.casting = null;
    const def = SPELLS[spell.spell];
    const e = def.effect;
    const power = spell.power ?? 1;
    const hand = { x: att.pos.x + att.aimDir.x * 0.35, y: att.pos.y + att.aimDir.y * 0.35 };
    this.bursts.push({ pos: hand, radius: 0.35, height: 1.0, color: def.tint, t: 0, life: 0.3 });
    att.sinceCombat = 0;
    if (e.kind === "bolt") {
      const dir = on ? this.unit({ x: on.pos.x - att.pos.x, y: on.pos.y - att.pos.y }) : att.aimDir;
      this.launchBolt(att, dir, e, power, spellKind(spell.spell));
      if (on === this.player) this.people.journal.saw(att.def.sheet, "cast");
    } else if (e.kind === "heal") {
      const who = on && on.alive ? on : att;
      const before = who.hp;
      who.hp = Math.min(who.maxHp, who.hp + Math.round(e.hp * power));
      this.bursts.push({ pos: { ...who.pos }, radius: 0.9, height: 0.9, color: def.tint, t: 0, life: 0.7 });
      if (who.hp > before) this.floaters.push({ pos: { ...who.pos }, text: `+${Math.round(who.hp - before)}`, color: "#7fdc6a", t: 0, big: false });
      if (this.dist(att, this.player) < 14) this.people.journal.saw(att.def.sheet, "heal");
    } else if (e.kind === "bind" && on?.alive) {
      on.rooted = Math.max(on.rooted, e.seconds * power);
      this.bursts.push({ pos: { ...on.pos }, radius: on.radius * 1.8, height: 0, color: def.tint, t: 0, life: 0.6, ring: true });
      this.hit(att, on, { damage: e.damage, knockback: 0, magic: true, kind: spellKind(spell.spell) });
    } else if (e.kind === "blast") {
      this.bursts.push({ pos: { ...att.pos }, radius: e.radius, height: 0, color: def.tint, t: 0, life: 0.45, ring: true });
      for (const c of [...this.characters]) {
        if (!this.canHit(att, c, true) || this.dist(c, att) > e.radius + c.radius) continue;
        this.hit(att, c, { damage: e.damage, knockback: e.knockback, magic: true, kind: spellKind(spell.spell) });
      }
    }
  }

  /** A charge running into someone (Character.charging): each it meets takes the blow once. */
  private chargeContacts(): void {
    for (const att of this.characters) {
      const ch = att.charging;
      if (!ch || !att.alive) continue;
      for (const c of this.characters) {
        if (ch.struck.has(c) || !this.canHit(att, c)) continue;
        if (this.dist(c, att) > att.radius + c.radius + 0.15) continue;
        // Ahead of it, not beside: a charge that has gone past does not turn.
        if ((c.pos.x - att.pos.x) * ch.dir.x + (c.pos.y - att.pos.y) * ch.dir.y < 0) continue;
        ch.struck.add(c);
        if (c === this.player) this.people.journal.saw(att.def.sheet, "charge");
        this.hit(att, c, { damage: ch.def.damage, knockback: ch.def.knockback, kind: ch.def.kind, inflicts: ch.def.inflicts, heavy: true });
        // It thunders on a little way past.
        ch.left = Math.min(ch.left, 1.2);
      }
    }
  }

  /** A charge ended against a tree or a rock (World). */
  dazed(c: Character): void {
    this.floaters.push({ pos: { ...c.pos }, text: "Dazed", color: AILMENTS.stun.tint, t: 0, big: false });
    this.shake = Math.max(this.shake, this.dist(c, this.player) < 8 ? 0.15 : 0);
  }

  /** A hunter springs at its quarry as it strikes (up to POUNCE metres), so its bite reaches
   *  prey on the run. Returns the way the blow goes. */
  private pounce(att: Character): Vec2 {
    const brain = this.brains.get(att);
    const prey = brain?.hunting ? brain.target : null;
    if (!prey?.alive || prey.hidden) return att.aimDir;
    const dx = prey.pos.x - att.pos.x;
    const dy = prey.pos.y - att.pos.y;
    const d = Math.hypot(dx, dy);
    const touch = att.attack.range * 0.5 + att.radius + prey.radius;
    if (d <= touch || d > touch + POUNCE || (dx * att.aimDir.x + dy * att.aimDir.y) / d < 0.3) return att.aimDir;
    this.moveBody(att, (dx / d) * (d - touch), (dy / d) * (d - touch));
    return { x: dx / d, y: dy / d };
  }

  /** The player steps in as the blade lands (up to LUNGE metres) at a foe just out of reach
   *  ahead: the one being attacked, else the nearest monster in front, so a blow catches one
   *  on the run. Returns the way the blow goes. */
  private lunge(att: Character): Vec2 {
    const aim = att.aimDir;
    // Full reach, and where a step brings it: half the reach in, so the blade lands well.
    const full = (c: Character) => att.attack.range + att.radius + c.radius;
    const touch = (c: Character) => full(c) - att.attack.range * 0.5;
    const ahead = (c: Character) => {
      const dx = c.pos.x - att.pos.x;
      const dy = c.pos.y - att.pos.y;
      const d = Math.hypot(dx, dy);
      return { dx, dy, d, cos: d > 1e-3 ? (dx * aim.x + dy * aim.y) / d : 1 };
    };
    let prey: Character | null = null;
    const t = this.attackTarget;
    if (t && this.canHit(att, t)) prey = t;
    else {
      let best = Infinity;
      for (const c of this.characters) {
        if (c.faction !== "monster" || !this.canHit(att, c)) continue;
        const a = ahead(c);
        if (a.cos < 0.5 || a.d > full(c) + LUNGE) continue;
        if (a.d < best) {
          best = a.d;
          prey = c;
        }
      }
    }
    if (!prey) return aim;
    const { dx, dy, d, cos } = ahead(prey);
    // Already in reach, the blow lands as it is; too far, or not in front, it falls short.
    if (d <= full(prey) || d > full(prey) + LUNGE || cos < 0.5) return aim;
    const step = Math.min(LUNGE, d - touch(prey));
    this.moveBody(att, (dx / d) * step, (dy / d) * step);
    return { x: dx / d, y: dy / d };
  }

  /** Practice for the weapon in the player's hand: a swing at nothing, or a blow on `c`. */
  private practiseWeapon(what: "air" | "hit", c?: Character, crit = false): void {
    const skill = this.hero.weaponSkill;
    const level = this.hero.skills[skill].level;
    const amount = what === "air"
      ? weaponPractice(level, "air")
      : weaponPractice(level, c!.faction === "neutral" ? "tame" : "foe", c!.def.xp);
    this.practise(skill, crit ? amount * 2 : amount);
  }

  /** Whom a melee swing from `att` along `aim` (a unit vector) would strike: the first body
   *  the blade meets stops it, so only the nearest in the cone (favouring the one straight
   *  ahead), or the nearest few when the attack's `hits` allows more. */
  private meleeVictims(att: Character, aim: Vec2): Character[] {
    const a = att.attack;
    const cosHalf = Math.cos(((a.arc / 2) * Math.PI) / 180);
    const inCone: { c: Character; score: number }[] = [];
    for (const c of this.characters) {
      if (!this.canHit(att, c)) continue;
      const dx = c.pos.x - att.pos.x;
      const dy = c.pos.y - att.pos.y;
      const d = Math.hypot(dx, dy);
      if (d > a.range + att.radius + c.radius) continue;
      const ahead = d > 0.2 ? (dx * aim.x + dy * aim.y) / d : 1;
      if (ahead < cosHalf) continue;
      inCone.push({ c, score: d - c.radius - ahead * 0.6 });
    }
    inCone.sort((x, y) => x.score - y.score);
    return inCone.slice(0, Math.max(1, a.hits ?? 1)).map((v) => v.c);
  }

  /** Where an arrow loosed from `from` along `dir` (a unit vector) would stop, and whom it
   *  would strike first (the same steps as updateArrows, with everyone standing still). */
  private arrowPath(from: Character, dir: Vec2, range: number): { end: Vec2; victim: Character | null } {
    const STEP = 0.2;
    let pos = { x: from.pos.x + dir.x * 0.4, y: from.pos.y + dir.y * 0.4 };
    for (let left = range; left > 0; left -= STEP) {
      const step = Math.min(STEP, left);
      pos = { x: pos.x + dir.x * step, y: pos.y + dir.y * step };
      if (!this.map.contains(pos.x, pos.y) || this.map.blocksArrow(pos.x, pos.y)) return { end: pos, victim: null };
      for (const c of this.characters) {
        if (!this.canHit(from, c, true)) continue;
        if (Math.hypot(c.pos.x - pos.x, c.pos.y - pos.y) <= c.radius + 0.12 + this.slack(from)) return { end: pos, victim: c };
      }
    }
    return { end: pos, victim: null };
  }

  /** How much wider than a body a shot from `c` strikes (SHOT_SLACK for the player's side). */
  private slack(c: Character): number {
    return c.faction === "player" ? SHOT_SLACK : 0;
  }

  /** Can `att`'s blows hurt `c`? `ranged`: an arrow, bolt or spell, which reaches a flying
   *  monster high in the air (never a bird on the wing). */
  private canHit(att: Character, c: Character, ranged = false): boolean {
    if (!c.alive || c.hidden || c.blink > 0 || c === att) return false;
    if (c.flying && !c.def.flyer) return false;
    if (c.high && !ranged) return false;
    // An animal's blows land on what it hunts or fights back against (another animal too),
    // and otherwise on the player only.
    const target = this.brains.get(att)?.target;
    if (target === c) return true;
    if (c.faction === att.faction) return false;
    return att.faction !== "neutral" || c === this.player;
  }

  /** One blow or arrow from `att` landing on `c`. `kind` is what it harms by (for `c`'s
   *  resistances): the attack's own, or else the weapon in hand's. */
  private hit(att: Character, c: Character, a: Pick<AttackDef, "damage" | "knockback" | "kind" | "inflicts" | "heavy" | "pull"> & { magic?: boolean; splash?: boolean }): void {
    // A nimble foe rolls aside from what it sees coming (defs.ts, dodge).
    if (c.def.dodge && c !== this.player && this.faces(c, att, 120) && this.rng() < c.def.dodge) {
      const from = this.unit({ x: c.pos.x - att.pos.x, y: c.pos.y - att.pos.y });
      const side = this.rng() < 0.5 ? 1 : -1;
      if (c.dodge({ x: -from.y * side, y: from.x * side })) {
        this.floaters.push({ pos: { ...c.pos }, text: "Dodged", color: "#c9b994", t: 0, big: false });
        att.sinceCombat = 0;
        this.brains.get(c)?.provoke(att);
        return;
      }
    }
    // The player's and companions' blows come from their kit's attack, and their armour
    // softens the blows they take. A spell's damage is its own (magic: true).
    const attKit = this.kitOf(att);
    const defKit = this.kitOf(c);
    // Gear that slips blows and arrows (gear.ts, dodge).
    if (defKit && !a.magic && defKit.charm.dodge && this.rng() < defKit.charm.dodge) {
      this.floaters.push({ pos: { ...c.pos }, text: "Slipped", color: "#c9b994", t: 0, big: false });
      att.sinceCombat = 0;
      return;
    }
    // A weapon's own magic, on its blows and a bow's arrows (gear.ts, Edge).
    const edge = attKit && !a.magic && !a.splash ? attKit.edge : undefined;
    const crit = !!attKit && this.rng() < (a.magic ? SPELL_CRIT : attKit.critChance);
    const range = attKit && !a.magic ? attKit.damage : a.damage;
    let dmg = range[0] + Math.floor(this.rng() * (range[1] - range[0] + 1));
    if (crit) dmg = Math.round(dmg * 1.75);
    // What it is proof against, or weak to (defs.ts, resist).
    const kind = a.kind ?? (attKit && !a.magic ? WEAPONS[attKit.weapon].kind : undefined);
    let mult = this.resistOf(c, kind);
    // A bane of its kind (a spider-bane blade); gear proof against a family (a wolf-ward ring).
    const bane = edge?.bane && ofKin(c.def.sheet, edge.bane.kin) ? edge.bane : undefined;
    if (bane && !bane.slays) mult *= bane.mult ?? 2;
    for (const [kin, w] of Object.entries(defKit?.charm.kinWard ?? {}) as [Kin, number][]) {
      if (ofKin(att.def.sheet, kin)) mult *= Math.max(0, 1 - w);
    }
    // A shield held to the front (defs.ts, guard): blows from there do a share of their harm.
    const guard = c.def.guard;
    const guarded = !!guard && this.faces(c, att, guard.arc);
    dmg = Math.round(dmg * mult * (guarded ? guard!.mult : 1));
    if (guarded) this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text: "Blocked", color: "#a9c4d8", t: 0, big: false });
    // A potion of embers: the player's blows and arrows burn (and fire has its own resistance);
    // so does gear that burns (gear.ts, burns).
    let burn = (att === this.player && !a.magic ? this.hero.boonPower("fire") : 0) + (attKit && !a.magic && !a.splash ? attKit.charm.burns ?? 0 : 0);
    // A weapon's added harm (a burning blade's fire, a storm blade's shock), against its own resistance.
    let extra = 0;
    if (edge?.harm) {
      extra = Math.round(edge.harm.damage * this.resistOf(c, edge.harm.kind));
      if (edge.harm.kind === "fire") burn += edge.harm.damage;
      else dmg += extra;
    }
    burn = Math.round(burn * this.resistOf(c, "fire"));
    dmg += burn;
    // The bane that slays: any blow that lands kills.
    if (bane?.slays && c.alive) dmg = Math.max(dmg, Math.ceil(c.hp));
    if (att === this.player && kind && mult !== 1) this.people.journal.resisted(c.def.sheet, kind, mult);
    // Burned, a troll stops knitting its wounds for a while (defs.ts, regen).
    const regen = c.def.regen;
    if (regen?.stoppedBy && (kind === regen.stoppedBy || (burn > 0 && regen.stoppedBy === "fire"))) {
      if (c.regenPause <= 0 && c.alive) this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.4 }, text: "Burned: no mending", color: "#ff9a3c", t: 0, big: false });
      c.regenPause = regen.pause;
      if (att === this.player) this.people.journal.saw(c.def.sheet, "burn");
    }
    // Venom in its skin: striking it barehanded poisons the hand (defs.ts, venomSkin).
    if (c.def.venomSkin && attKit && !a.magic && attKit.weapon === "fist" && this.rng() < c.def.venomSkin.chance) {
      this.inflict(att, c.def.venomSkin, c);
      if (att === this.player) this.people.journal.saw(c.def.sheet, "venom");
    }
    if (c.def.regen && att === this.player && c.hp < c.maxHp * 0.9) this.people.journal.saw(c.def.sheet, "regen");
    if (dmg <= 0) {
      // Proof against it: no harm done, though it feels the blow.
      this.floaters.push({ pos: { ...c.pos }, text: "Unharmed", color: "#a8a49a", t: 0, big: false });
      att.sinceCombat = 0;
      this.brains.get(c)?.provoke(att);
      return;
    }
    const raw = dmg;
    // A shield catches some blows, and takes most of their force.
    const blocked = !!defKit && this.rng() < defKit.blockChance;
    // A heavy blow (a bear's, an ogre's) breaks through a shield: half still lands.
    if (blocked) dmg = Math.max(1, Math.round(dmg * (1 - (a.heavy ? 0.5 : BLOCK_STOPS))));
    if (defKit) dmg = defKit.damageTaken(dmg);
    if (!c.takeHit(dmg, att, a.knockback + (edge?.knock ?? 0))) return;
    // A blade that drinks: a share of the harm comes back to the striker as HP.
    if (attKit?.charm.drain && !a.splash && att.alive) att.hp = Math.min(att.maxHp, att.hp + dmg * attKit.charm.drain);
    // Thorns: whoever strikes a wearer in reach takes harm back.
    const thorns = defKit?.charm.thorns;
    if (thorns && !a.magic && !att.attack.shot && att !== c && this.dist(att, c) < att.radius + c.radius + 3) this.scathe(att, thorns, c, "#c8e070");
    if (edge) this.edgeStrikes(att, attKit!, c, edge, dmg);
    // A wisp blinks out of sight when struck (defs.ts, blinks).
    if (c.def.blinks && c.alive) {
      c.blink = c.def.blinks;
      if (att === this.player) this.people.journal.saw(c.def.sheet, "blink");
    }
    // What the blow leaves in the wound; a shield turns it.
    if (a.inflicts && !blocked && c.alive && this.rng() < a.inflicts.chance) this.inflict(c, a.inflicts, att);
    // A venomed weapon in hand (a wyvern's sting) leaves its own.
    const venom = attKit && !a.magic ? attKit.weaponInflicts : undefined;
    if (venom && !blocked && c.alive && this.rng() < venom.chance) this.inflict(c, venom, att);
    // A tongue draws its catch in (a mire toad's).
    if (a.pull && c.alive && !this.shrugs(c, "grab")) this.pullToward(c, att, a.pull);
    // A potion of rime: now and then a blow freezes the foe to the spot.
    const rime = att === this.player && !a.magic ? this.hero.boonPower("frost") : 0;
    if (rime && c.alive && this.rng() < FROST_CHANCE) c.rooted = Math.max(c.rooted, rime);
    if (att === this.player && !a.magic) this.practiseWeapon("hit", c, crit);
    if (c === this.player) {
      this.practise("toughness", dmg / 4);
      if (this.hero.shielded) this.practise("shield", raw / 3 + (blocked ? 1 : 0));
      if (this.work) this.stopWork();
    }
    if (blocked) this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text: "Blocked", color: "#a9c4d8", t: 0, big: false });

    att.sinceCombat = 0;
    // The beasts' own fights (a fox at a hen, wolves at a deer) do not jolt the screen.
    const ours = att.faction === "player" || c.faction === "player";
    if (ours) this.hitStop = Math.max(this.hitStop, crit ? 0.09 : 0.05);
    // Shrugged off: grey; hurting more than it should: orange.
    const fend = mult < 0.75 ? "#a8a49a" : mult > 1.25 ? "#ffb050" : null;
    this.floaters.push({
      pos: { ...c.pos },
      text: crit ? `${dmg}!` : `${dmg}`,
      color: c.faction === "player" ? "#ff6b5a" : crit ? "#ffd75e" : fend ?? (burn ? VIRTUES.fire.tint : "#ffffff"),
      t: 0,
      big: crit,
    });
    if (c === this.player) this.shake = 0.3;
    this.brains.get(c)?.provoke(att);
    if (att.faction === "player" && c.def.animal?.kept && !c.def.guards) this.rouseDogs(c, att);
    if (this.talking && (c === this.player || c === this.talking.npc.c)) this.endTalk();
    if (att === this.player) this.wrongPerson(c);
    if (!c.alive) this.fallen(c, att);
  }

  /** Someone on the player's side has hurt a farm's stock (`c`): the farm dogs near it
   *  (defs.ts, guards) go for them. */
  private rouseDogs(c: Character, att: Character): void {
    for (const n of this.npcs) {
      const g = n.c.def.guards;
      if (!g || n.who || !n.c.alive || !(n.brain instanceof AnimalBrain)) continue;
      if (this.dist(n.c, c) > g && this.dist(n.c, att) > g) continue;
      if (n.brain.defend(att)) this.floaters.push({ pos: { x: n.c.pos.x, y: n.c.pos.y - 0.3 }, text: "Grrr!", color: "#e0a060", t: 0, big: false });
    }
  }

  /** What a weapon's magic does after a blow has landed on `c` for `dmg`: lightning leaps on,
   *  a burst hurts those about, and a brittle blade may shatter. */
  private edgeStrikes(att: Character, kit: Hero, c: Character, edge: WeaponEdge, dmg: number): void {
    const near = (r: number) => this.characters
      .filter((o) => o !== c && this.canHit(att, o, true) && Math.hypot(o.pos.x - c.pos.x, o.pos.y - c.pos.y) <= r + o.radius)
      .sort((x, y) => Math.hypot(x.pos.x - c.pos.x, x.pos.y - c.pos.y) - Math.hypot(y.pos.x - c.pos.x, y.pos.y - c.pos.y));
    if (edge.harm?.chain) {
      const tint = edge.harm.kind === "shock" ? "#fff2a0" : "#ffffff";
      for (const o of near(CHAIN_REACH).slice(0, edge.harm.chain)) {
        this.zap(c.pos, o.pos, tint);
        this.scathe(o, Math.max(1, Math.round(edge.harm.damage * this.resistOf(o, edge.harm.kind))), att, tint);
      }
    }
    if (edge.burst) {
      const b = edge.burst;
      const color = b.kind === "fire" ? "#ff9a3c" : b.kind === "frost" ? "#9fe3f2" : b.kind === "shock" ? "#fff2a0" : "#e0d0b0";
      this.bursts.push({ pos: { ...c.pos }, radius: b.radius, height: 0.6, color, t: 0, life: 0.45 });
      this.burnWebs(c.pos, b.radius, b.kind);
      const share = Math.max(1, Math.round(dmg * b.share));
      for (const o of near(b.radius)) this.hit(att, o, { damage: [share, share], knockback: 2, kind: b.kind, magic: true, splash: true });
    }
    if (edge.brittle && this.rng() < edge.brittle) {
      const id = kit.worn.main!;
      delete kit.worn.main;
      this.floaters.push({ pos: { x: att.pos.x, y: att.pos.y - 0.4 }, text: `The ${ITEMS[id].name} shatters!`, color: "#ff7a64", t: 0, big: true });
      this.bursts.push({ pos: { ...att.pos }, radius: 0.6, height: 1.1, color: ITEMS[id].tint, t: 0, life: 0.4 });
      if (att === this.player) {
        this.syncHero();
        this.saveHero();
      } else {
        const n = this.npcOf(att);
        if (n?.outfit) this.dress(att, kit, n.outfit);
      }
    }
  }

  /** A crackle of lightning from one point to another, drawn as a short-lived glow on each. */
  private zap(from: Vec2, to: Vec2, color: string): void {
    const steps = Math.max(2, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 0.6));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const jitter = i < steps ? (this.rng() - 0.5) * 0.4 : 0;
      this.bursts.push({ pos: { x: from.x + (to.x - from.x) * t + jitter, y: from.y + (to.y - from.y) * t - jitter }, radius: 0.18, height: 1.0, color, t: 0, life: 0.25 });
    }
  }

  /** `c` has just died, at `att`'s hand (or of what `att` left in it). */
  private fallen(c: Character, att: Character | null): void {
    const member = c.faction === "player" && c !== this.player ? this.npcOf(c) : undefined;
    if (member?.summoned) {
      member.summoned.left = Math.min(member.summoned.left, 1.2);
    } else if (member?.who) {
      member.downed = 0;
      this.party.downed(member.who!.id);
    } else if (att && c !== this.player && att.faction === "player") {
      const killer = att !== this.player ? this.npcOf(att) : undefined;
      if (killer?.who && this.rng() < 0.3) this.party.bark(killer.who.id, "kill");
      if (c.def.animal?.kept) this.stockKilled(c);
      this.onKill(c);
    }
  }

  /** Draws `c` up to `metres` toward `att`, stopping short of touching, along whatever is clear. */
  private pullToward(c: Character, att: Character, metres: number): void {
    const d = this.dist(c, att);
    const room = d - c.radius - att.radius - 0.15;
    const go = Math.min(metres, Math.max(0, room));
    if (go <= 0) return;
    const dir = this.unit({ x: att.pos.x - c.pos.x, y: att.pos.y - c.pos.y });
    const STEP = 0.2;
    for (let done = 0; done < go; done += STEP) this.moveBody(c, dir.x * Math.min(STEP, go - done), dir.y * Math.min(STEP, go - done));
  }

  /** Whether `other` is within `arc` degrees of the way `c` faces. */
  private faces(c: Character, other: Character, arc: number): boolean {
    const dx = other.pos.x - c.pos.x;
    const dy = other.pos.y - c.pos.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) return true;
    return (dx * c.aimDir.x + dy * c.aimDir.y) / d >= Math.cos(((arc / 2) * Math.PI) / 180);
  }

  /** How much of a kind of harm `c` takes (1 when it has no say). */
  private resistOf(c: Character, kind: DamageKind | undefined): number {
    if (!kind) return 1;
    const kit = this.kitOf(c);
    if (kit) return Math.max(0, 1 - (kit.charm.resist?.[kind] ?? 0));
    return c.def.resist?.[kind] ?? 1;
  }

  /** Whether gear lets `c` shrug off an ailment, or being seized (`grab`: a tongue, a web, a
   *  root). Says so over them if it does. */
  private shrugs(c: Character, what: Ailment | "grab"): boolean {
    const ward = this.kitOf(c)?.charm.ward;
    const w = Math.max(ward?.[what] ?? 0, what === "root" ? (ward?.grab ?? 0) : 0);
    if (!w || this.rng() >= w) return false;
    this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text: "Shrugged off", color: "#c9e0b0", t: 0, big: false });
    return true;
  }

  /** Harm that is no blow (thorns, a lightning leap): straight off `c`'s HP, with a number. */
  private scathe(c: Character, damage: number, from: Character, color: string): void {
    if (!c.alive || damage <= 0) return;
    c.hp = Math.max(0, c.hp - damage);
    c.sinceCombat = 0;
    this.floaters.push({ pos: { ...c.pos }, text: `${damage}`, color, t: 0, big: false });
    this.brains.get(c)?.provoke(from);
    if (c.hp > 0) return;
    c.die();
    this.fallen(c, from);
  }

  /** Leaves an ailment on `c` from a blow of `by`'s. The player learns what a foe can do to
   *  them by suffering it (the almanac). */
  private inflict(c: Character, f: Inflict, by: Character | null): void {
    if (this.shrugs(c, f.ailment)) return;
    const fresh = !c.ailments[f.ailment];
    c.afflict(f.ailment, f.seconds, f.power ?? 0, by);
    if (fresh) this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text: AILMENTS[f.ailment].name, color: AILMENTS[f.ailment].tint, t: 0, big: false });
    if (c === this.player && by && by !== this.player) this.people.journal.suffered(by.def.sheet, f.ailment);
  }

  /** A tick of poison or bleeding (World): it hurts past armour and shields, and does not
   *  flinch the body or make it briefly unhittable as a blow does. */
  ailing(c: Character, ailment: Ailment, damage: number, from: Character | null): void {
    if (!c.alive) return;
    c.hp = Math.max(0, c.hp - damage);
    c.sinceCombat = 0;
    this.floaters.push({ pos: { ...c.pos }, text: `${damage}`, color: AILMENTS[ailment].tint, t: 0, big: false });
    if (c === this.player && this.work) this.stopWork();
    if (c.hp > 0) return;
    c.die();
    this.fallen(c, from);
  }

  /** Arrows fly on until they hit someone, an obstacle (a tree, a wall), or run out of range. */
  private updateArrows(dt: number): void {
    const STEP = 0.2;
    this.arrows = this.arrows.filter((arrow) => {
      let travel = Math.min(arrow.speed * dt, arrow.left);
      arrow.left -= travel;
      while (travel > 0) {
        const step = Math.min(STEP, travel);
        travel -= step;
        const was = arrow.pos;
        arrow.pos = { x: arrow.pos.x + arrow.dir.x * step, y: arrow.pos.y + arrow.dir.y * step };
        if (!this.map.contains(arrow.pos.x, arrow.pos.y) || this.map.blocksArrow(arrow.pos.x, arrow.pos.y)) {
          this.arrowFell(arrow, was);
          return false;
        }
        for (const c of this.characters) {
          if (!this.canHit(arrow.from, c, true)) continue;
          if (Math.hypot(c.pos.x - arrow.pos.x, c.pos.y - arrow.pos.y) > c.radius + 0.12 + this.slack(arrow.from)) continue;
          if (arrow.missile && c === this.player) this.people.journal.saw(arrow.from.def.sheet, "throw");
          this.hit(arrow.from, c, { damage: arrow.damage ?? arrow.from.attack.damage, knockback: arrow.knockback, kind: arrow.kind, inflicts: arrow.inflicts });
          // The player's arrow stays in what it struck, to be pulled out of the body, unless
          // it broke.
          if (arrow.ammo && this.rng() < ARROW_PULLED) {
            const st = this.stuck.get(c) ?? {};
            st[arrow.ammo] = (st[arrow.ammo] ?? 0) + 1;
            this.stuck.set(c, st);
          }
          return false;
        }
      }
      if (arrow.left > 0) return true;
      this.arrowFell(arrow, arrow.pos);
      return false;
    });
  }

  /** The player's arrow that missed comes down near `at` (where it struck a wall or tree, or
   *  ran out of flight): found again lying there, or lost (in water, or broken). One lying by
   *  others of its kind joins their pile. */
  private arrowFell(arrow: Arrow, at: Vec2): void {
    if (!arrow.ammo || this.rng() >= ARROW_FOUND || !this.map.contains(at.x, at.y)) return;
    const c = this.map.nearestClear(at, 0.15);
    if (Math.hypot(c.x - at.x, c.y - at.y) > 1 || this.waterDepth(c) > 0) return;
    const near = this.piles.find((p) => p.id === arrow.ammo && Math.hypot(p.pos.x - c.x, p.pos.y - c.y) < ARROW_GATHER);
    if (near) near.qty++;
    else this.piles.push({ id: arrow.ammo, qty: 1, pos: c, at: this.people.clock });
    this.chests.save();
  }

  // ---------------------------------------------------------------- update

  update(dt: number): void {
    this.time += dt;
    this.handleGlobalKeys();
    this.updateHotbar();
    this.updateBook(dt);
    // The menu pauses the game, and so does the book.
    if (this.menu.open || this.book.open) {
      this.input.endFrame();
      return;
    }
    if (this.mouseHeld) {
      if (this.input.mouseDown[0]) {
        this.input.clicks = [];
      } else this.mouseHeld = false;
    }
    if (this.transition) {
      this.transition.t += dt;
      if (this.transition.phase === "in" && this.transition.t >= FADE) this.transition = null;
      this.input.endFrame();
      return;
    }
    // Asleep: nothing moves; in the dark the night passes.
    if (this.sleep) {
      const sl = this.sleep;
      sl.t += dt;
      if (!sl.woke && sl.t >= SLEEP_OUT) {
        sl.woke = true;
        this.wake();
      }
      if (sl.t >= SLEEP_OUT + SLEEP_HOLD + SLEEP_IN) {
        this.sleep = null;
        this.note({ text: `Day ${dayOf(this.people.clock)}: you wake rested`, color: "#f3ead0", big: true });
      }
      this.input.endFrame();
      return;
    }

    // Hit-stop: freeze the simulation for a few frames on impact for weight.
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.input.endFrame();
      return;
    }

    this.people.clock += (24 * dt) / DAY_SECONDS;
    if ((this.clockSaveTimer -= dt) <= 0) {
      this.clockSaveTimer = CLOCK_SAVE_EVERY;
      this.noteWild();
      this.people.save();
    }
    if ((this.dayTimer -= dt) <= 0) {
      this.dayTimer = DAY_TICK;
      this.keepDays();
      this.tendHorses();
    }
    if ((this.regrowTimer -= dt) <= 0) {
      this.regrowTimer = 2;
      this.regrow();
    }
    this.updatePlayer(dt);
    this.people.journal.tick(dt);
    if ((this.watchTimer -= dt) <= 0) {
      this.watchTimer = 0.5;
      this.watch();
    }
    // New sightings are kept even if nothing else saves what people remember for a while.
    const journal = this.people.journal;
    if ((this.journalSaveTimer -= dt) <= 0 && journal.version !== this.journalSaved) {
      this.journalSaveTimer = 5;
      this.journalSaved = journal.version;
      this.people.save();
    }
    // A path that has run into something (pathfinding could not see it, or a body is in the
    // way) is given up rather than run against forever.
    // A plain walk tries once more from where it stuck (the body that was in the way may be
    // gone round now) before giving up.
    const goal = this.playerPath?.[this.playerPath.length - 1];
    if (this.player.stuckTime > 0.5 && goal && !this.attackTarget && !this.talkTarget && !this.stuckRetried) {
      this.stuckRetried = true;
      this.player.stuckTime = 0;
      this.moveTo(goal, false);
    } else if (this.player.stuckTime > 0.5 && (this.playerPath || this.attackTarget || this.talkTarget)) {
      this.playerPath = null;
      this.attackTarget = null;
      this.talkTarget = null;
      this.attackOnArrival = false;
      this.pendingUse = null;
      this.pendingPickup = null;
      this.pendingPlace = null;
      this.pendingWork = null;
      this.mountTarget = null;
    }
    this.wild.hour = hourOf(this.people.clock);
    this.wild.lit = this.wisp > 0 || !!this.hero.charm.light;
    this.wildList = this.npcs.filter((n) => !n.who && !n.summoned && n.c.alive && !n.c.hidden).map((n) => ({ c: n.c, brain: n.brain }));
    for (const n of this.npcs) n.brain.update(dt, n.brain instanceof Brain ? this.quarry(n.c) : this.player, this.map);
    this.watchAmbushes();
    this.updateWebs(dt);
    // Sleepers lie still: only their fade-in goes on (they may have just been put to bed).
    for (const c of this.characters) {
      if (this.asleep(c)) c.age += dt;
      else if (this.seated(c)) {
        // Seated: the animation plays, but nothing moves them (Character.update would stop
        // the talking loop, as it stops any state with a move speed when standing still).
        c.age += dt;
        c.invuln = Math.max(0, c.invuln - dt);
        c.anim.update(dt);
      } else c.update(dt, this);
    }
    this.chargeContacts();
    this.updateMembers(dt);
    this.party.update(dt);
    this.memberWantsWord();
    this.separateBodies();
    this.respawnNpcs();
    this.keepCarcasses(dt);
    this.checkExit();
    this.checkDoor();
    // A chest closes when the player walks away from it (or leaves the map).
    const open = this.openChest;
    if (open && (!this.props.includes(open.prop)
      || Math.hypot(open.prop.pos.x - this.player.pos.x, open.prop.pos.y - this.player.pos.y) > USE_REACH + 1.5)) {
      this.shutChest();
    }

    const p = this.player;
    this.syncHero();
    if (p.alive) this.hero.regainMe(dt, p.sinceCombat <= 5);
    // Health does not come back by itself: food mends it for a while after eating, and a
    // potion of vigour as it lasts (in a fight too). A night's sleep mends all of it.
    // A filth fever stops all mending.
    if (p.alive && !p.ailments.fever) p.hp = Math.min(p.maxHp, p.hp + (this.hero.mealRegen + this.hero.boonRegen) * dt);
    this.hero.tickMeals(dt);
    this.hero.tickBoons(dt);
    this.hero.tickCharges(dt);
    if (this.hero.tickBlessings(dt)) this.note({ text: "A spell wears off", color: "#b9a4ff" });
    for (const n of this.members) {
      n.kit?.tickCharges(dt);
      n.kit?.tickBoons(dt);
    }
    this.updateAllies(dt);
    for (const w of Object.values(this.spellWait)) w.left = Math.max(0, w.left - dt);
    this.wisp = Math.max(0, this.wisp - dt);
    // Riding grows with riding about, faster at a gallop.
    if (p.mount && (p.moveDir.x !== 0 || p.moveDir.y !== 0)) this.practise("riding", p.wantRun ? dt : dt * 0.4);
    // Stealth grows with sneaking about (once taught).
    if (p.sneaking && (p.moveDir.x !== 0 || p.moveDir.y !== 0)) this.practise("stealth", dt);
    if ((this.heroSaveTimer -= dt) <= 0) {
      this.heroSaveTimer = HERO_SAVE_EVERY;
      this.saveHero();
      if (this.party.members.length) this.people.save();  // members' HP, wages and kits
    }
    // (Not while stalking with a bow: a hunter waits crouched as long as it takes.)
    if (p.alive && p.armed && p.sinceCombat > 12 && p.anim.is("guard") && !p.sneaking) p.toggleWeapon();

    const k = 1 - Math.exp(-8 * dt);
    this.cam.x += (p.pos.x - this.cam.x) * k;
    this.cam.y += (p.pos.y - this.cam.y) * k;
    this.shake = Math.max(0, this.shake - dt);

    this.updateArrows(dt);
    this.noArrowsSaid += dt;
    this.updateBolts(dt);
    this.updateBreaths(dt);
    for (const b of this.bursts) b.t += dt;
    this.bursts = this.bursts.filter((b) => b.t < b.life);
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter((f) => f.t < 1.1);
    if (this.marker && (this.marker.t += dt) > 0.6) this.marker = null;
    this.dialogue.update(this.canvas);
    this.shopWindow.update(this.canvas);
    this.bankWindow.update(this.canvas);
    this.giftWindow.update(this.canvas);

    this.input.endFrame();
  }

  private handleGlobalKeys(): void {
    const inp = this.input;
    // While the menu is open, only Esc (back a page, or close) reaches the game.
    if (this.menu.open) {
      if (inp.hit("Escape")) this.menu.back();
      return;
    }
    // While the book is open: Esc or the open tab's key shuts it, another tab's key turns to
    // that tab, Q and E to the tab before and after. Nothing else happens.
    const keyed = BOOK_TABS.find((t) => inp.hit(...t.keys))?.id;
    if (this.book.open) {
      if (inp.hit("Escape")) this.closeBook();
      else if (inp.hit("KeyQ")) this.openBook(this.book.next(-1));
      else if (inp.hit("KeyE")) this.openBook(this.book.next(1));
      else if (keyed) {
        if (keyed === this.book.tab) this.closeBook();
        else this.openBook(keyed);
      }
      return;
    }
    if (keyed) this.openBook(keyed);
    if (this.book.open) return;
    if (inp.wheel) {
      this.zoomIndex = Math.max(0, Math.min(ZOOMS.length - 1, this.zoomIndex - Math.sign(inp.wheel)));
    }
    if (inp.hit("Equal", "NumpadAdd")) this.zoomIndex = Math.min(ZOOMS.length - 1, this.zoomIndex + 1);
    if (inp.hit("Minus", "NumpadSubtract")) this.zoomIndex = Math.max(0, this.zoomIndex - 1);
    if (inp.hit("KeyG")) this.debug = !this.debug;
    if (inp.hit("KeyH")) this.showHelp = !this.showHelp;
    if (inp.hit("Escape")) {
      // Esc puts away a spell waiting for its target, ends a conversation or closes a trade
      // window first, else opens the menu.
      if (this.aiming) this.aiming = null;
      else if (this.placing) this.cancelPlacing();
      else if (this.shopWindow.open || this.bankWindow.open) this.closeShop();
      else if (this.giftWindow.open) this.closeGifts();
      else if (this.talking) this.endTalk();
      else if (this.openChest) this.shutChest();
      else if (this.trading) this.trading = null;
      else if (!this.transition) this.menu.show();
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const inp = this.input;
    p.moveDir = { x: 0, y: 0 };
    // A melee swing out of a run carries the player on into it; a bow is loosed standing.
    p.momentum = this.hero.shoots || this.work ? 0 : 1;
    this.hovered = this.pick(inp.mouseX, inp.mouseY);

    if (!p.alive && p.mount) this.dismount();  // thrown: the horse stands there
    if (!p.alive) {
      if (inp.hit("KeyR") && p.deadTime > 1) this.riseAtHome();
      return;
    }

    p.wantRun = !inp.down("ShiftLeft", "ShiftRight");
    if (inp.hit("KeyC")) p.crouched = !p.crouched;
    if (inp.hit("KeyF", "Tab")) p.toggleWeapon();
    if (inp.hit("KeyX") && p.mount) this.dismount();
    // On horseback there is no fighting: get down first.
    if (p.mount && (this.attackTarget || this.attackOnArrival)) {
      this.attackTarget = null;
      this.attackOnArrival = false;
      this.note({ text: "Get down to fight (X)", color: "#e8e0c8" });
    }
    // Walking up to a horse to ride it: once beside it, up you get.
    const mt = this.mountTarget;
    if (mt && (!mt.c.alive || !this.npcs.includes(mt) || p.mount)) this.mountTarget = null;
    else if (mt && this.dist(mt.c, p) <= p.radius + mt.c.radius + MOUNT_REACH) {
      this.mountTarget = null;
      this.playerPath = null;
      this.mountUp(mt);
    }

    const usable = this.pickUsable(inp.mouseX, inp.mouseY);
    const talker = this.hovered && this.npcOf(this.hovered)?.who;
    this.hoveredPile = this.hovered ? null : this.pickPile(inp.mouseX, inp.mouseY);
    const door = this.hovered || this.hoveredPile || usable ? null : this.pickDoor(inp.mouseX, inp.mouseY);
    const job = this.hovered || this.hoveredPile || door ? null : this.jobAt(inp.mouseX, inp.mouseY);
    this.canvas.style.cursor = (usable && !this.hovered) || talker || this.hoveredPile || door || (job && typeof job !== "string") ? "pointer" : "";

    // The hotbar's keys (in a conversation, or with a shop or gift window open, the numbers
    // are answers instead).
    if (!this.talking && !this.shopWindow.open && !this.bankWindow.open && !this.giftWindow.open) {
      for (let i = 0; i < HOTBAR_SIZE; i++) if (inp.hit(`Digit${i + 1}`, `Numpad${i + 1}`)) this.useHotbar(i, true);
    }
    // A spell waiting for its target: a left click casts it there, a right click puts it away.
    // Either way the click does nothing else.
    if (this.aiming && (this.talking || this.shopWindow.open || this.bankWindow.open || this.giftWindow.open)) this.aiming = null;
    if (this.aiming) {
      this.canvas.style.cursor = "crosshair";
      const click = inp.clicks[0];
      if (click) {
        const aim = this.aiming;
        this.aiming = null;
        inp.clicks = [];
        if (click.button === 0) {
          this.castSpell(aim.spell, this.mouseToWorld(click.x, click.y), this.pick(click.x, click.y), aim.index);
          this.mouseHeld = true;  // holding the button on must not walk the player there
        }
      }
    }
    // Setting something down: a left click puts it there (walking up first), a right click
    // puts it back; R turns a chest.
    if (this.placing && (this.talking || this.book.open || !p.alive || p.mount)) this.cancelPlacing();
    if (this.placing) {
      this.canvas.style.cursor = "crosshair";
      const pl = this.placing;
      if (pl.kind === "chest" && inp.hit("KeyR")) {
        const yaws = yawsOf(pl.prop);
        pl.yaw = yaws[(yaws.indexOf(pl.yaw) + 1) % yaws.length];
      }
      const click = inp.clicks[0];
      if (click) {
        inp.clicks = [];
        this.mouseHeld = true;
        if (click.button === 0) this.placeAt(this.mouseToWorld(click.x, click.y));
        else this.cancelPlacing();
      }
    }

    // In conversation the player stands still: a number key answers. Moving, a click or an
    // attack breaks it off, and then does what it would have.
    if (this.talking) {
      const t = this.talking;
      const kx = +inp.down("KeyD", "ArrowRight") - +inp.down("KeyA", "ArrowLeft");
      const ky = +inp.down("KeyS", "ArrowDown") - +inp.down("KeyW", "ArrowUp");
      const far = Math.hypot(t.npc.c.pos.x - p.pos.x, t.npc.c.pos.y - p.pos.y) > TALK_LEAVE;
      const brain = t.npc.brain;
      const upset = !t.npc.c.alive || (listens(brain) && !brain.calm);
      // A conversation someone else started while the player was on the move waits for the
      // keys (and the button) to be let go before moving can end it.
      if (t.held && !kx && !ky && !inp.mouseDown[0]) t.held = false;
      const moved = !t.held && (kx || ky || inp.clicks.length > 0);
      if (moved || inp.hit("Space", "KeyJ", "KeyF", "Tab") || far || upset) this.endTalk();
      else {
        // (While their shop window is open, the number keys are not answers.)
        for (let i = 0; i < 9 && !this.shopWindow.open && !this.bankWindow.open && !this.giftWindow.open; i++) {
          if (inp.hit(`Digit${i + 1}`, `Numpad${i + 1}`)) {
            this.answer(t.talk.ended ? -1 : i);
            break;
          }
        }
        return;
      }
    }
    // Walking up to someone to talk: once near enough, the conversation starts.
    const tt = this.talkTarget;
    if (tt && (!tt.c.alive || !this.npcs.includes(tt))) this.talkTarget = null;
    else if (tt && Math.hypot(tt.c.pos.x - p.pos.x, tt.c.pos.y - p.pos.y) <= p.radius + tt.c.radius + TALK_REACH) {
      this.talkTarget = null;
      this.playerPath = null;
      this.startTalk(tt);
      return;
    }
    if (this.pendingPlace && Math.hypot(this.pendingPlace.x - p.pos.x, this.pendingPlace.y - p.pos.y) <= PLACE_REACH) {
      const at = this.pendingPlace;
      this.pendingPlace = null;
      this.playerPath = null;
      this.placeAt(at);
    }
    if (this.pendingPickup && Math.hypot(this.pendingPickup.pos.x - p.pos.x, this.pendingPickup.pos.y - p.pos.y) < PICKUP_REACH) {
      this.pickUp(this.pendingPickup);
      this.pendingPickup = null;
      this.playerPath = null;
    }
    if (this.pendingUse && Math.hypot(this.pendingUse.pos.x - p.pos.x, this.pendingUse.pos.y - p.pos.y) < USE_REACH) {
      this.useProp(this.pendingUse);
      this.pendingUse = null;
      this.playerPath = null;
    }
    if (this.pendingWork && this.inReach(this.pendingWork)) {
      const job = this.pendingWork;
      this.pendingWork = null;
      this.playerPath = null;
      this.startWork(job);
    }
    // At work, the player stays put; moving, a click or an attack stops it, then does what it
    // would have. Fishing, Space or a left click on the water (or by the float) strikes.
    if (this.work) {
      const moved = inp.down("KeyD", "ArrowRight", "KeyA", "ArrowLeft", "KeyS", "ArrowDown", "KeyW", "ArrowUp");
      const job = this.work;
      if (!moved && job.kind === "fish" && job.cast) {
        const click = inp.clicks.find((c) => c.button === 0 && this.strikesLine(job, c.x, c.y));
        if (click || inp.hit("Space", "KeyJ")) {
          inp.clicks = inp.clicks.filter((c) => !(c.button === 0 && this.strikesLine(job, c.x, c.y)));
          this.strike(job, click && this.castSpot(click.x, click.y));
          if (!this.work) return;  // the bag is full: fishing stopped, and the key is spent
        }
      }
      if (moved || inp.clicks.length || inp.hit("KeyF", "Tab") || (this.work?.kind !== "fish" && inp.hit("Space", "KeyJ"))) this.stopWork();
      else {
        this.updateWork(dt);
        return;
      }
    }

    for (const click of inp.clicks) {
      const w = this.mouseToWorld(click.x, click.y);
      this.attackOnArrival = false;
      this.shootInPlace = false;
      if (click.button === 0) {
        // A left click attacks enemies only; on a peaceful animal it walks there, and on a
        // party member it talks or walks (a right click attacks anything).
        const picked = this.pick(click.x, click.y);
        const target = picked && picked.faction !== "neutral" && picked.faction !== "player" ? picked : null;
        const person = picked && !target ? this.npcOf(picked) : null;
        const pile = target || person?.who ? null : this.pickPile(click.x, click.y);
        const use = target || pile ? null : this.pickUsable(click.x, click.y);
        const door = target || person?.who || use || pile ? null : this.pickDoor(click.x, click.y);
        const job = target || person?.who || use || pile || door ? null : this.jobAt(click.x, click.y);
        this.pendingUse = null;
        this.pendingPickup = null;
        this.pendingWork = null;
        this.talkTarget = null;
        const horse = picked && !p.mount ? this.npcOf(picked) : null;
        this.mountTarget = null;
        if (horse && SADDLED.includes(horse.key) && horse.c.alive) {
          this.attackTarget = null;
          if (!this.hero.knows("riding")) this.note({ text: "You don't know how to ride", color: "#e8e0c8" });
          else if (!this.riderSheet) this.note({ text: "No rider sheet yet", color: "#e8e0c8" });
          else {
            this.mountTarget = horse;
            this.repath = 0;
            this.playerPath = null;
          }
        } else if (pile) {
          // A pile on the ground: walk to it and pick it up.
          this.attackTarget = null;
          if (Math.hypot(pile.pos.x - p.pos.x, pile.pos.y - p.pos.y) < PICKUP_REACH) this.pickUp(pile);
          else {
            this.pendingPickup = pile;
            this.moveTo(this.map.nearestClear(pile.pos, p.radius), true);
          }
        } else if (typeof job === "string") {
          this.attackTarget = null;
          this.floaters.push({ pos: { ...p.pos }, text: job, color: "#e8e0c8", t: 0, big: false });
        } else if (job) {
          this.attackTarget = null;
          if (this.inReach(job)) this.startWork(job);
          else {
            this.pendingWork = job;
            this.moveTo(this.workStand(job), true);
          }
        } else if (person?.bed) {
          // Asleep: near enough, they mumble; otherwise the player only learns they sleep.
          this.attackTarget = null;
          if (this.dist(person.c, p) < 6) this.mumble(person);
          else this.note({ text: `${person.who!.def.name} is asleep` });
        } else if (person?.who) {
          // A left click on someone: walk up to them and talk.
          this.attackTarget = null;
          this.talkTarget = person;
          this.repath = 0;
          this.playerPath = null;
        } else if (use) {
          this.attackTarget = null;
          if (Math.hypot(use.pos.x - p.pos.x, use.pos.y - p.pos.y) < USE_REACH) this.useProp(use);
          else {
            this.pendingUse = use;
            this.moveTo(this.map.nearestClear(use.pos, p.radius), true);
          }
        } else if (target) {
          this.attackTarget = target;
          this.playerPath = null;
          this.repath = 0;
        } else if (door) {
          // A door: walk onto its door point and through (even the one just come in by).
          this.attackTarget = null;
          this.doorLock = false;
          this.moveTo(this.map.nearestClear({ x: door.x, y: door.y }, p.radius), true);
        } else {
          this.attackTarget = null;
          this.moveTo(w, true);
          this.holdMoveTimer = 0.25;
        }
      } else if (click.button === 2) {
        // On a creature: go to it and attack once in reach (as a left click does). On the
        // ground: walk there, then swing (at whatever is in reach, else straight ahead).
        // With a bow, shoot at the creature or the spot from where the player stands.
        this.pendingUse = null;
        this.pendingPickup = null;
        this.pendingWork = null;
        this.talkTarget = null;
        const picked = this.pick(click.x, click.y);
        const target = picked && picked.faction !== "player" ? picked : null;
        if (this.hero.shoots) {
          this.playerPath = null;
          if (target) {
            this.attackTarget = target;
            this.shootInPlace = true;
          } else {
            this.attackTarget = null;
            const aim = { x: w.x - p.pos.x, y: w.y - p.pos.y };
            p.tryAttack(Math.hypot(aim.x, aim.y) > 1e-3 ? aim : undefined);
          }
        } else if (target) {
          this.attackTarget = target;
          this.playerPath = null;
          this.repath = 0;
        } else {
          this.attackTarget = null;
          if (Math.hypot(w.x - p.pos.x, w.y - p.pos.y) < 0.3) {
            this.playerPath = null;
            p.tryAttack({ x: w.x - p.pos.x, y: w.y - p.pos.y });
          } else {
            this.moveTo(w, true);
            this.attackOnArrival = this.map.contains(w.x, w.y) && !!this.playerPath;
          }
        }
      }
    }

    // Holding the left button on the ground keeps walking towards the cursor.
    if (inp.mouseDown[0] && !this.attackTarget && !this.mouseHeld) {
      this.holdMoveTimer -= dt;
      if (this.holdMoveTimer <= 0) {
        this.holdMoveTimer = 0.2;
        this.moveTo(this.mouseToWorld(inp.mouseX, inp.mouseY), false);
      }
    }

    const kx = +inp.down("KeyD", "ArrowRight") - +inp.down("KeyA", "ArrowLeft");
    const ky = +inp.down("KeyS", "ArrowDown") - +inp.down("KeyW", "ArrowUp");

    if (inp.hit("Space", "KeyJ")) {
      this.attackTarget = null;
      this.attackOnArrival = false;
      this.playerPath = null;
      // A bow is aimed by hand: it shoots toward the mouse pointer.
      if (this.hero.shoots) {
        const m = this.aimAt(inp.mouseX, inp.mouseY);
        const aim = { x: m.x - p.pos.x, y: m.y - p.pos.y };
        p.tryAttack(Math.hypot(aim.x, aim.y) > 1e-3 ? aim : p.aimDir);
      } else p.tryAttack(this.autoAim());
    }

    if (kx || ky) {
      // Keyboard always wins over click-to-move.
      this.playerPath = null;
      this.attackTarget = null;
      this.talkTarget = null;
      this.mountTarget = null;
      this.attackOnArrival = false;
      this.shootInPlace = false;
      this.pendingPlace = null;
      p.moveDir = compassDirToWorld(kx, ky);
    } else if (this.attackTarget) {
      const t = this.attackTarget;
      if (!t.alive) {
        this.attackTarget = null;
      } else {
        const dx = t.pos.x - p.pos.x;
        const dy = t.pos.y - p.pos.y;
        const reach = p.attack.range + p.radius + t.radius;
        if (this.shootInPlace || Math.hypot(dx, dy) <= reach * 0.9) {
          if (!p.isAttacking && p.tryAttack({ x: dx, y: dy }) && !inp.mouseDown[0] && !inp.mouseDown[2]) {
            this.attackTarget = null; // one click = one swing; hold to keep swinging
          }
        } else {
          this.repath -= dt;
          if (this.repath <= 0 || !this.playerPath) {
            this.repath = 0.3;
            this.playerPath = this.map.lineClear(p.pos, t.pos, p.radius)
              ? [{ ...t.pos }]
              : this.map.findPath(p.pos, t.pos, p.radius);
          }
          this.followPlayerPath();
        }
      }
    } else if (this.mountTarget) {
      // Walking up to a horse: re-routed now and then, as it may wander (or a gate open).
      const t = this.mountTarget.c;
      this.repath -= dt;
      if (this.repath <= 0 || !this.playerPath) {
        this.repath = 0.3;
        this.playerPath = this.map.lineClear(p.pos, t.pos, p.radius) ? [{ ...t.pos }] : this.map.findPath(p.pos, t.pos, p.radius);
      }
      this.followPlayerPath();
    } else if (this.talkTarget) {
      const t = this.talkTarget.c;
      this.repath -= dt;
      if (this.repath <= 0 || !this.playerPath) {
        this.repath = 0.3;
        // No way round to them (shut in behind a counter): straight at them, up to the
        // counter, which is near enough to talk across.
        this.playerPath = this.map.lineClear(p.pos, t.pos, p.radius) ? [{ ...t.pos }] : this.map.findPath(p.pos, t.pos, p.radius) ?? [{ ...t.pos }];
      }
      this.followPlayerPath();
    } else if (this.playerPath) {
      this.followPlayerPath();
    }
  }

  // ------------------------------------------------------------ conversation

  private npcOf(c: Character): Npc | undefined {
    return this.npcs.find((n) => n.c === c);
  }

  /** Starts a conversation with someone; `from` begins it at that node (they started it). */
  private startTalk(npc: Npc, from?: string): void {
    const brain = npc.brain;
    const p = this.player;
    p.face({ x: npc.c.pos.x - p.pos.x, y: npc.c.pos.y - p.pos.y });
    if (npc.bed) {
      this.mumble(npc);
      return;
    }
    if (!listens(brain) || !brain.calm) {
      this.floaters.push({ pos: { ...npc.c.pos }, text: "Won't stop to talk", color: "#e8e0c8", t: 0, big: false });
      return;
    }
    const game = this;
    const talk = new Talk(npc.who!.id, npc.who!.def, {
      get hero() { return game.hero; },
      get people() { return game.people; },
      get armed() { return game.player.armed; },
      note: (n) => this.note(n),
      gainXp: (n) => {
        for (const note of this.hero.gainXp(n)) this.note(note);
      },
      heal: (n) => {
        // A meal or a drink taken there and then: it mends over time, as food does.
        this.hero.eat(n);
        this.note({ text: `+${n} HP over ${MEAL_SECS}s`, color: "#7fdc6a" });
      },
      party: this.party,
      doing: (id) => {
        const stop = PEOPLE[id] ? stopNow(PEOPLE[id], this.people.clock) : null;
        return stop ? doingAt(stop) : null;
      },
    }, from);
    this.talking = { npc, talk, from, held: !!from };
    if (from) this.mouseHeld = this.input.mouseDown[0];
    const j = this.people.journal;
    j.seePerson(npc.who!.id, npc.who!.def, npc.key, npc.variant, this.placeOf(npc.c.pos));
    j.beginTalk(talk, this.placeText(npc.c.pos));
    noteHint(talk);
    brain.listening = { speaking: speakTime(talk.text) };
    this.dialogue.show(talk);
  }

  /**
   * A member owed money and unhappy about it (party.ts) comes to the player and starts the
   * conversation: once no foe is near, nothing else is open, and they are at the player's side.
   * The player stops what they were doing. They start at their `dues` node (`dues_last` for a
   * last warning); someone without one only says so.
   */
  private memberWantsWord(): void {
    const m = this.party.wantsWord();
    const p = this.player;
    if (!m || !p.alive || this.talking || this.talkTarget || this.shopWindow.open || this.bankWindow.open || this.giftWindow.open || this.sleep || this.transition) return;
    const npc = this.memberNpc(m.id);
    if (!npc?.c.alive || !listens(npc.brain) || !npc.brain.calm) return;
    if (p.sinceCombat < 5 || this.foes().some((f) => this.dist(f, p) < 15)) return;
    // They catch up first (they follow a step or two behind).
    if (this.dist(npc.c, p) > 4) return;
    const nodes = npc.who!.def.talk.nodes;
    const node = m.word === "last" && nodes.dues_last ? "dues_last" : "dues";
    this.party.spoke(m.id);
    if (!nodes[node]) {
      this.party.bark(m.id, "unpaid", { owed: coinText(m.owed) });
      return;
    }
    this.playerPath = null;
    this.attackTarget = null;
    this.attackOnArrival = false;
    this.aiming = null;
    if (this.work) this.stopWork();
    if (this.openChest) this.shutChest();
    this.note({ text: `${npc.who!.def.name} wants a word`, color: "#ecd27a", big: true });
    this.startTalk(npc, node);
  }

  /** An answer from the conversation box or a number key; -1 (or any, once it has ended) closes it. */
  private answer(i: number): void {
    const t = this.talking;
    if (!t) return;
    if (i < 0 || t.talk.ended) {
      this.endTalk();
      return;
    }
    const before = t.talk.text;
    const j = this.people.journal;
    j.chose(t.talk, i);
    const left = t.talk.choose(i);
    this.syncHero();
    if (t.talk.shopping) {
      // The answer opened their shop: the window takes the conversation box's place. Its
      // prices go in the journal, and again after every trade (opinion shades them).
      this.dialogue.hide();
      const shop: Shop = new Shop(t.talk, () => {
        this.syncHero();
        this.saveHero();
        j.sawShop(t.talk.id, shop);
      });
      j.sawShop(t.talk.id, shop);
      j.note("You traded.");
      this.shopWindow.show(shop);
      return;
    }
    if (t.talk.banking) {
      // The answer opened the bank: its window takes the conversation box's place.
      this.dialogue.hide();
      this.bankWindow.show(t.talk);
      return;
    }
    // (A goodbye ends it without a new line from them.)
    if (!left) j.heard(t.talk);
    if (t.talk.reaction) j.note(t.talk.reaction.text);
    if (left) {
      // The answer was a goodbye: close now, keeping how it went down as a note.
      const r = t.talk.reaction;
      if (r) this.note({ text: r.text, color: r.color });
      this.endTalk();
      return;
    }
    // (Read after the answer: joining or leaving the party gives them a new brain.)
    const brain = t.npc.brain;
    if (listens(brain) && brain.listening && t.talk.text !== before) brain.listening.speaking = speakTime(t.talk.text);
  }

  /** Shuts the shop window: the conversation goes on where it was. */
  private closeShop(): void {
    const t = this.talking;
    this.shopWindow.hide();
    this.bankWindow.hide();
    if (!t) return;
    t.talk.resume();
    this.people.journal.heard(t.talk);
    this.dialogue.show(t.talk);
  }

  /** "Give a gift" in the conversation box: the gift window takes its place. */
  private openGifts(): void {
    const t = this.talking;
    if (!t || t.talk.ended || t.talk.gifted || this.shopWindow.open || this.bankWindow.open) return;
    this.giftBag = bagCounts(this.hero);
    this.dialogue.hide();
    this.giftWindow.show(t.talk);
  }

  /** Shuts the gift window (given or not): the conversation goes on, with their answer. */
  private closeGifts(): void {
    const t = this.talking;
    const was = this.giftWindow.open;
    this.giftWindow.hide();
    if (!t || !was) return;
    // Written down: what was given (if anything left the bag), their answer, and how it went.
    const j = this.people.journal;
    const now = bagCounts(this.hero);
    const given = Object.keys(this.giftBag ?? {}).find((id) => (now[id] ?? 0) < this.giftBag![id]);
    this.giftBag = null;
    if (given) j.note(`You gave ${t.talk.name} a gift: ${ITEMS[given].name}.`);
    j.heard(t.talk);
    if (t.talk.reaction) j.note(t.talk.reaction.text);
    this.syncHero();
    this.saveHero();
    this.dialogue.show(t.talk);
    const brain = t.npc.brain;
    if (listens(brain) && brain.listening) brain.listening.speaking = speakTime(t.talk.text);
  }

  private endTalk(): void {
    const t = this.talking;
    this.shopWindow.hide();
    this.bankWindow.hide();
    this.giftWindow.hide();
    if (!t) return;
    this.talking = null;
    // Walked off from someone who came to talk about money, without an answer: they mind, and
    // will ask again.
    if (t.from && !t.talk.ended && t.talk.node === t.from && this.party.has(t.npc.who!.id)) {
      this.party.brushedOff(t.npc.who!.id, t.from === "dues_last" ? "last" : "dues");
    }
    t.talk.end();
    this.people.journal.endTalk();
    if (listens(t.npc.brain)) t.npc.brain.listening = null;
    this.dialogue.hide();
  }

  /** The player has struck someone who talks: they, and those who saw, think less of the
   *  player, and word gets round; killing one sets everyone on the map against them. */
  private wrongPerson(c: Character): void {
    const victim = this.npcOf(c);
    if (!victim?.who) return;
    const people = this.people;
    people.sway(people.memory(victim.who.id, victim.who.def), HIT_OPINION);
    if (!people.world.includes("villager_hurt")) people.world.push("villager_hurt");
    const killed = !c.alive;
    if (killed) {
      people.memory(victim.who.id, victim.who.def).dead = true;
      if (!people.world.includes("villager_killed")) people.world.push("villager_killed");
    }
    for (const n of this.npcs) {
      if (n === victim || !n.who || !n.c.alive) continue;
      const near = Math.hypot(n.c.pos.x - c.pos.x, n.c.pos.y - c.pos.y) < WITNESS;
      if (killed) people.sway(people.memory(n.who.id, n.who.def), KILL_OPINION);
      else if (near) people.sway(people.memory(n.who.id, n.who.def), WITNESS_OPINION);
    }
    people.save();
  }

  /** Someone's stock or pet killed by the player's side: those who see it think less of the
   *  player. Nobody else hears of it. */
  private stockKilled(c: Character): void {
    const people = this.people;
    const saw: string[] = [];
    for (const n of this.npcs) {
      if (!n.who || !n.c.alive || this.party.has(n.who.id) || this.asleep(n.c)) continue;
      if (Math.hypot(n.c.pos.x - c.pos.x, n.c.pos.y - c.pos.y) > STOCK_WITNESS) continue;
      if (!this.map.lineClear(n.c.pos, c.pos, 0.05)) continue;
      people.sway(people.memory(n.who.id, n.who.def), STOCK_OPINION);
      saw.push(n.who.def.name);
    }
    if (!saw.length) return;
    const who = saw.length === 1 ? saw[0] : saw.length === 2 ? `${saw[0]} and ${saw[1]}` : `${saw[0]} and others`;
    this.note({ text: `${who} saw you kill the ${c.def.name.toLowerCase()}`, color: "#e08060" });
    people.save();
  }

  private moveTo(w: Vec2, showMarker: boolean): void {
    const p = this.player;
    if (showMarker) this.stuckRetried = false;
    const size = this.map.size;
    if (!this.map.contains(w.x, w.y)) {
      // Past the edge: through the nearest opening to the next map if that edge has one,
      // otherwise to the edge itself.
      const out = this.exitRoute(w);
      if (out) {
        this.playerPath = out;
        if (showMarker) this.marker = { pos: out[out.length - 1], t: 0 };
        return;
      }
      w = { x: Math.min(size - 0.5, Math.max(0.5, w.x)), y: Math.min(size - 0.5, Math.max(0.5, w.y)) };
    }
    if (this.map.lineClear(p.pos, w, p.radius)) this.playerPath = [w];
    else {
      // Round whatever is in the way; but a way round far longer than the straight line (the
      // far side of a river with no bridge near, the inside of a walled yard) is not taken.
      const path = this.map.findPath(p.pos, w, p.radius);
      const end = path?.[path.length - 1];
      let walk = 0;
      let at = p.pos;
      for (const q of path ?? []) {
        walk += Math.hypot(q.x - at.x, q.y - at.y);
        at = q;
      }
      const straight = end ? Math.hypot(end.x - p.pos.x, end.y - p.pos.y) : 0;
      if (!path || walk > straight * DETOUR_RATIO + DETOUR_SLACK) {
        this.playerPath = null;
        if (showMarker) this.note({ text: path ? "Too far round to get there from here" : "No way through to there", color: "#c8b890" });
        return;
      }
      this.playerPath = path;
    }
    if (showMarker && this.playerPath) this.marker = { pos: this.playerPath[this.playerPath.length - 1], t: 0 };
  }

  /**
   * A path out through an open edge toward a point beyond it: to the inside of the nearest
   * gap on the edge the point lies furthest past, then a step out past the edge, which loads
   * the next map. Null when that edge has no way through or the gap cannot be reached.
   */
  private exitRoute(w: Vec2): Vec2[] | null {
    const p = this.player;
    const size = this.map.size;
    let edge: Edge | null = null;
    let deepest = 0;
    for (const e of EDGES) {
      const { inward } = edgeCoords(e, w.x, w.y, size);
      if (inward < deepest) {
        deepest = inward;
        edge = e;
      }
    }
    const info = edge && this.map.data.edges[edge];
    if (!edge || !info?.neighbours.length || !info.gaps.length) return null;
    const along = edgeCoords(edge, w.x, w.y, size).along;
    const margin = p.radius + 0.4;
    let best: number | null = null;
    for (const [a, b] of info.gaps) {
      if (b - a < margin * 2) continue;
      const at = Math.min(b - margin, Math.max(a + margin, along));
      if (best === null || Math.abs(at - along) < Math.abs(best - along)) best = at;
    }
    if (best === null) return null;
    const [ix, iy] = fromEdge(edge, 1, best, size);
    const [ox, oy] = fromEdge(edge, -1.2, best, size);
    const inside = { x: ix, y: iy };
    const path = this.map.lineClear(p.pos, inside, p.radius) ? [inside] : this.map.findPath(p.pos, inside, p.radius);
    if (!path) return null;
    return [...path, { x: ox, y: oy }];
  }

  private followPlayerPath(): void {
    const p = this.player;
    p.precise = false;
    while (this.playerPath && this.playerPath.length) {
      const wp = this.playerPath[0];
      const last = this.playerPath.length === 1;
      const dx = wp.x - p.pos.x;
      const dy = wp.y - p.pos.y;
      const d = Math.hypot(dx, dy);
      // Steering (Character.steer) wanders up to 0.3 m off the line, so a waypoint on the way
      // counts as reached from a little further; the last one is walked onto exactly.
      if (d < (last ? 0.12 : 0.5)) {
        this.playerPath.shift();
        continue;
      }
      p.moveDir = { x: dx / d, y: dy / d };
      p.precise = last && d < 0.8;
      return;
    }
    this.playerPath = null;
    if (this.attackOnArrival) {
      this.attackOnArrival = false;
      p.tryAttack(this.autoAim());
    }
  }

  /** Keyboard attacks snap to the nearest enemy in reach, preferring ones in front. */
  private autoAim(): Vec2 {
    const p = this.player;
    let best: Vec2 | null = null;
    let bestScore = Infinity;
    for (const n of this.npcs) {
      const c = n.c;
      if (!c.alive || c.high || c.hidden || c.faction === "player") continue;
      const dx = c.pos.x - p.pos.x;
      const dy = c.pos.y - p.pos.y;
      const d = Math.hypot(dx, dy);
      if (d > p.attack.range + p.radius + c.radius + 0.8) continue;
      const ahead = d > 0 ? (dx * p.aimDir.x + dy * p.aimDir.y) / d : 1;
      // A monster in reach is preferred over an animal.
      const score = d - ahead * 0.6 + (c.faction === "neutral" ? 1.5 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = { x: dx, y: dy };
      }
    }
    return best ?? p.aimDir;
  }

  /** Pushes overlapping living bodies apart. */
  private separateBodies(): void {
    const cs = this.characters.filter((c) => c.alive && !c.flying && !this.asleep(c) && !this.seated(c));
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) {
        const a = cs[i];
        const b = cs[j];
        let dx = b.pos.x - a.pos.x;
        let dy = b.pos.y - a.pos.y;
        let d = Math.hypot(dx, dy);
        const min = a.radius + b.radius;
        if (d >= min) continue;
        if (d < 1e-4) {
          dx = 1;
          dy = 0;
          d = 1e-4;
        }
        const push = (min - d) / 2;
        this.moveBody(a, (-dx / d) * push, (-dy / d) * push);
        this.moveBody(b, (dx / d) * push, (dy / d) * push);
      }
    }
  }

  /** Wild creatures come back a game day after they were killed (RESPAWN_HOURS): the dead
   *  are noted (People.wild), their bodies cleared once faded, and they return out of the
   *  player's sight once the day is up. */
  private respawnNpcs(): void {
    const wild = (this.people.wild[this.map.data.id] ??= {});
    this.npcs = this.npcs.filter((n) => {
      if (n.c.alive || n.who || !n.slot) return true;
      const rec = (wild[n.slot] ??= {});
      if (rec.dead === undefined) {
        rec.dead = this.people.clock;
        delete rec.hp;
        delete rec.at;
      }
      if (n.c.opacity > 0) return true;  // the body still lies there
      this.brains.delete(n.c);
      this.unborn.push({ key: n.key, home: n.home, variant: n.variant, keep: n.keep, hours: n.hours, den: n.den, pack: n.pack, lair: n.lair, slot: n.slot, due: rec.dead + respawnHours(n.key) });
      return false;
    });
    this.unborn = this.unborn.filter((u) => {
      if (this.people.clock < u.due) return true;
      const toPlayer = Math.hypot(u.home.x - this.player.pos.x, u.home.y - this.player.pos.y);
      // Don't pop in near the player, unless it is quick to come back (a leech, sunk in its pool).
      if (toPlayer < 14 && !DEFS[u.key]?.respawn) return true;
      delete wild[u.slot];
      const fresh = this.makeNpc(u.key, u.home, u.variant);
      fresh.keep = u.keep;
      fresh.hours = u.hours;
      fresh.den = u.den;
      fresh.pack = u.pack;
      fresh.lair = u.lair;
      fresh.slot = u.slot;
      this.wildHabits(fresh);
      this.npcs.push(fresh);
      return false;
    });
  }

  /** Notes this map's dead and hurt wild creatures in People.wild (so they stay so when the
   *  player comes back, or loads a save), and forgets the whole ones. */
  private noteWild(): void {
    if (!this.map) return;
    const wild = (this.people.wild[this.map.data.id] ??= {});
    for (const n of this.npcs) {
      if (!n.slot || n.who) continue;
      if (!n.c.alive) {
        wild[n.slot] = { dead: wild[n.slot]?.dead ?? this.people.clock };
      } else if (n.c.hp < n.c.maxHp) wild[n.slot] = { hp: n.c.hp, at: this.people.clock };
      else delete wild[n.slot];
    }
    if (!Object.keys(wild).length) delete this.people.wild[this.map.data.id];
    this.noteHorses();
  }

  // ------------------------------------------------------------ transforms

  private get scale(): number {
    return ZOOMS[this.zoomIndex] * this.dpr;
  }

  /** Camera position in zoom-1 screen space, snapped so pixels stay crisp. */
  private camScreen(): Vec2 {
    const s = worldToScreen(this.cam.x, this.cam.y);
    const sc = this.scale;
    let x = Math.round(s.x * sc) / sc;
    let y = Math.round(s.y * sc) / sc;
    if (this.shake > 0) {
      const m = this.shake * 10;
      x += Math.round((Math.random() - 0.5) * m);
      y += Math.round((Math.random() - 0.5) * m);
    }
    return { x, y };
  }

  private toCanvas(wx: number, wy: number, cam: Vec2): Vec2 {
    const s = worldToScreen(wx, wy);
    return {
      x: (s.x - cam.x) * this.scale + this.canvas.width / 2,
      y: (s.y - cam.y) * this.scale + this.canvas.height / 2,
    };
  }

  private mouseToWorld(cssX: number, cssY: number): Vec2 {
    const cam = this.camScreen();
    const sx = (cssX * this.dpr - this.canvas.width / 2) / this.scale + cam.x;
    const sy = (cssY * this.dpr - this.canvas.height / 2) / this.scale + cam.y;
    return screenToWorld(sx, sy);
  }

  /** The front-most living NPC whose sprite is under the cursor. */
  private pick(cssX: number, cssY: number): Character | null {
    const mx = cssX * this.dpr;
    const my = cssY * this.dpr;
    const cam = this.camScreen();
    let best: Character | null = null;
    let bestDepth = -Infinity;
    for (const n of this.npcs) {
      const c = n.c;
      if (!c.alive || (c.flying && !c.def.flyer) || c.hidden || c.lurk > 0.6) continue;
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      const [hw, h] = c.def.pickBox;
      const s = this.scale;
      if (mx < p.x - hw * s || mx > p.x + hw * s || my < p.y - h * s || my > p.y + 8 * s) continue;
      const depth = c.pos.x + c.pos.y;
      if (depth > bestDepth) {
        bestDepth = depth;
        best = c;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- render

  render(): void {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const s = this.scale;
    const cam = this.camScreen();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Pixel art stays crisp when scaled up; scaled down (zoomed out) it is smoothed, or
    // dropping every other pixel turns the dithered ground into a hatched, cloth-like weave.
    ctx.imageSmoothingEnabled = s < 1;
    ctx.imageSmoothingQuality = "high";
    this.scaled.begin(s);
    ctx.fillStyle = "#16323f";
    ctx.fillRect(0, 0, W, H);

    this.drawTerrain(cam);
    this.drawWaterOverlays(cam);
    this.drawDoorways(cam);
    this.drawScorches(cam);
    this.drawWebs(cam);
    if (this.debug) this.drawDebug(cam);
    this.drawMarker(cam);
    this.drawPiles(cam);
    this.drawPlacing(cam);

    // Depth sort: things further "down" the screen are in front. Corpses sink
    // a little so the living are drawn over them.
    const chars = this.characters
      .filter((c) => c.alive || c.deadTime < CORPSE_SECS)
      .sort((a, b) => a.pos.x + a.pos.y - (a.alive ? 0 : 1) - (b.pos.x + b.pos.y - (b.alive ? 0 : 1)));

    for (const c of chars) {
      if (this.wadeDepth(c) > 0 || c.lurk > 0.3 || this.asleep(c) || this.seated(c)) continue; // no shadow on water (a ring instead), sunk, in bed or seated
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      const fade = c.opacity;
      ctx.globalAlpha = 0.28 * fade;
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, c.radius * HALF_W * s * 1.3, c.radius * HALF_W * s * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.drawReach(cam);

    // Standing props and characters share one depth order.
    const items: { depth: number; prop?: Prop; slice?: Slice; c?: Character }[] = [];
    const visible = this.visibleProps(cam);
    for (const prop of visible) {
      if (prop.slices) for (const slice of prop.slices) items.push({ depth: slice.depth, prop, slice });
      else items.push({ depth: prop.pos.x + prop.pos.y, prop });
    }
    for (const c of chars) {
      const npc = this.asleep(c) || this.seated(c) ? this.npcOf(c) : undefined;
      const under = npc?.bed ?? npc?.seat?.prop;
      const own = this.characterDepth(c, visible);
      items.push({ depth: under ? Math.max(own, under.pos.x + under.pos.y) + 0.01 : own, c });
    }
    items.sort((a, b) => a.depth - b.depth);
    for (const { prop, slice, c } of items) {
      if (prop) {
        this.drawProp(prop, cam, slice);
        continue;
      }
      if (!c) continue;
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      ctx.globalAlpha = c.opacity;
      if (c.alive && c.invuln > 0.15) ctx.filter = "brightness(2.2)";
      else if (c === this.hovered || c === this.attackTarget) ctx.filter = "brightness(1.3)";
      const depth = this.wadeDepth(c);
      const sunk = c.def.lurks ? c.lurk * c.def.lurks.sink : 0;
      if (depth > 0 || sunk > 0) {
        // Wading: the body stands on the bed below the surface, so it is drawn lower and
        // cut off at the waterline, with a ring of foam around it. A swimmer floats instead:
        // it sinks only to its own float depth, so its paddling legs are under water. A
        // lurker lying in wait sinks further, out of sight (defs.ts, lurks).
        // (Surfaced, a lurker swims at the top of the water, so it can be seen to fight.)
        const wade = c.swimming || (c.def.animal?.swims && depth > 0.15) ? c.def.animal!.floatDepth
          : c.def.lurks ? Math.min(depth * SINK, 0.08) : depth * SINK;
        const under = Math.max(depth > 0 ? wade : 0, sunk);
        const sink = Math.round(under * PIXELS_PER_METER) * s;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, this.canvas.width, p.y);
        ctx.clip();
        c.anim.draw(ctx, p.x, p.y + sink, s);
        ctx.restore();
        ctx.filter = "none";
        if (c.alive) this.drawWadeRing(c, p);  // a body lying in the water leaves it still
      } else if (c.mount) {
        // On horseback: the horse, then the rider seated on it (same anchor and frame).
        c.mount.horse.draw(ctx, p.x, p.y, s);
        c.mount.rider.draw(ctx, p.x, p.y, s);
      } else if (this.asleep(c)) {
        // Lying on the mattress, not the floor, under a blanket: only the head shows. The
        // body is clipped to the uncovered pillow end, inside the bed's sides (the pose flings
        // its arms out), and the blanket drawn over the rest.
        const bed = this.npcOf(c)?.bed;
        if (bed) {
          ctx.save();
          ctx.beginPath();
          for (const [x, y] of this.pillowArea(bed, cam)) ctx.lineTo(x, y);
          ctx.closePath();
          ctx.clip();
        }
        c.anim.draw(ctx, p.x, p.y - Math.round(BED_TOP * PIXELS_PER_METER * SMOKE_UP) * s, s);
        if (bed) ctx.restore();
        if (bed) {
          const b = this.blanket(bed);
          const at = this.toCanvas(bed.pos.x, bed.pos.y, cam);
          const smooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = s < 1;
          ctx.drawImage(b.canvas, Math.round(at.x - b.ox * s), Math.round(at.y - b.oy * s), b.canvas.width * s, b.canvas.height * s);
          ctx.imageSmoothingEnabled = smooth;
        }
      } else {
        c.anim.draw(ctx, p.x, p.y, s);
      }
      ctx.filter = "none";
    }
    ctx.globalAlpha = 1;

    this.drawSmoke(cam);
    this.drawLight(cam);
    this.drawOverheadBars(cam);
    this.drawWork(cam);
    this.drawBarks(cam);
    this.drawArrows(cam);
    this.drawTongues(cam);
    this.drawMagic(cam);
    this.drawAim(cam);
    this.drawFloaters(cam);
    this.drawHud();
    this.drawFade();
  }

  /**
   * A character's sort depth. Against a structure (building, mountain) whose slices its
   * sprite overlaps, it is decided at the character's own column: in front of the
   * structure's front there, it goes after every slice it overlaps; behind, before them.
   */
  private characterDepth(c: Character, visible: Prop[]): number {
    let depth = c.pos.x + c.pos.y - (c.alive ? 0 : 1);
    const k = c.pos.x - c.pos.y;
    const reach = CHARACTER_HALF_WIDTH;
    for (const prop of visible) {
      if (!prop.slices) continue;
      const front = frontDepth(prop, k);
      if (front === null) continue;
      // The slices under the sprite: columns are k units wide, measured from the anchor.
      const kc = prop.pos.x - prop.pos.y;
      const v = prop.variant;
      const over = prop.slices.filter((sl) => {
        const a = (sl.x0 - v.anchor[0]) / HALF_W + kc;
        const b = (sl.x1 - v.anchor[0]) / HALF_W + kc;
        return b > k - reach && a < k + reach;
      });
      if (!over.length) continue;
      if (c.pos.x + c.pos.y > front - 0.05) depth = Math.max(depth, ...over.map((sl) => sl.depth + 0.001));
      else depth = Math.min(depth, ...over.map((sl) => sl.depth - 0.001));
    }
    return depth;
  }

  /** Standing props whose sprite overlaps the screen. Also eases their fade. */
  private visibleProps(cam: Vec2): Prop[] {
    const s = this.scale;
    const halfW = this.canvas.width / 2 / s;
    const halfH = this.canvas.height / 2 / s;
    const player = worldToScreen(this.player.pos.x, this.player.pos.y);
    const playerDepth = this.player.pos.x + this.player.pos.y;
    const out: Prop[] = [];
    for (const prop of this.props) {
      const v = prop.variant;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      const left = at.x - v.anchor[0] - cam.x;
      const top = at.y - v.anchor[1] - cam.y;
      if (left > halfW || top > halfH || left + v.w < -halfW || top + v.h < -halfH) continue;
      let target = 1;
      if (prop.asset.meta.fade_behind && this.player.alive && playerDepth < prop.pos.x + prop.pos.y) {
        const dx = player.x - at.x;
        const hidden = BODY_POINTS.some((up) => opaqueAt(prop.asset, v, dx, player.y - up - at.y));
        if (hidden) target = FADED;
      }
      prop.alpha += (target - prop.alpha) * 0.2;
      out.push(prop);
    }
    return out;
  }

  /**
   * Draws a prop, or one depth slice (a column) of a structure. A slice draws the whole
   * sprite, clipped to its column on whole canvas pixels: every slice then puts each pixel
   * exactly where the whole sprite would, and neighbouring columns share their edge, so no
   * seam shows (cutting the sprite into strips left faint lines where scaled or smoothed
   * strip edges met).
   */
  private drawProp(prop: Prop, cam: Vec2, slice?: Slice): void {
    const ctx = this.ctx;
    const s = this.scale;
    const v = prop.variant;
    const p = this.toCanvas(prop.pos.x, prop.pos.y, cam);
    const left = Math.round(p.x - v.anchor[0] * s);
    const top = Math.round(p.y - v.anchor[1] * s);
    ctx.globalAlpha = prop.alpha;
    if (slice) {
      const cx0 = slice.x0 === 0 ? left - 1 : Math.round(left + slice.x0 * s);
      const cx1 = slice.x1 === v.w ? left + Math.ceil(v.w * s) + 1 : Math.round(left + slice.x1 * s);
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx0, top - 1, cx1 - cx0, Math.ceil(v.h * s) + 2);
      ctx.clip();
    }
    const small = s < 1 ? this.scaled.get(prop.asset.image, v.x, v.y, v.w, v.h) : null;
    if (small) {
      // Resampled once for this zoom (see scaled.ts): drawn at about 1:1, unsmoothed.
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small.page, small.x, small.y, small.w, small.h, left, top, small.w, small.h);
      ctx.imageSmoothingEnabled = true;
    } else ctx.drawImage(prop.asset.image, v.x, v.y, v.w, v.h, left, top, v.w * s, v.h * s);
    if (slice) ctx.restore();
    this.ctx.globalAlpha = 1;
  }

  private drawTerrain(cam: Vec2): void {
    const s = this.scale;
    const w = this.canvas.width / s;
    const h = this.canvas.height / s;
    this.terrain.draw(this.ctx, cam.x - w / 2, cam.y - h / 2, w, h, s);
  }

  /** A soft, pulsing glow on the ground at every door that leads somewhere: building doors
   *  and cave mouths outside, the ways out inside. */
  private drawDoorways(cam: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    // Outside, a door point stands a step in front of the door (its in-direction points in);
    // inside, it is on the room's edge (pointing out), so the glow sits a little inside.
    const shift = this.map.data.interior ? -0.3 : 0.15;
    for (const d of this.map.data.doors) {
      const p = this.toCanvas(d.x + d.inX * shift, d.y + d.inY * shift, cam);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.2);
      const rx = HALF_W * s * 0.95;
      ctx.globalAlpha = 0.28 + pulse * 0.17;
      ctx.fillStyle = "#ffe9a8";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, rx / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      // A brighter ring that swells and fades, so the eye catches it.
      ctx.globalAlpha = 0.55 * (1 - pulse * 0.6);
      ctx.strokeStyle = "#fff4cc";
      ctx.lineWidth = Math.max(1, s);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * (1 + pulse * 0.25), (rx * (1 + pulse * 0.25)) / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Water depth around a character's feet, metres, or 0 on land and decks. */
  private wadeDepth(c: Character): number {
    const { x, y } = c.pos;
    // A rider's horse wades, not drawn sunk (the horse is tall enough for any ford).
    if (c.flying || c.mount || c.def.floats || !this.map.contains(x, y) || this.map.onDeck(x, y)) return 0;
    const d = this.map.depthAt(x, y);
    return d > 0.04 ? d : 0;
  }

  /** A ring of disturbed water where a body breaks the surface; it pulses while moving. */
  private drawWadeRing(c: Character, p: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    const foam = this.landscape.ground?.ramps.foam?.[3];
    const moving = c.moveDir.x !== 0 || c.moveDir.y !== 0;
    if (c.def.lurks?.calm && !moving) return;  // a lurker keeping still leaves the water unbroken
    const pulse = moving ? 0.5 + 0.5 * Math.sin(this.time * 9) : 0.5 + 0.2 * Math.sin(this.time * 2);
    const rx = c.radius * HALF_W * s * (1.25 + pulse * 0.25);
    ctx.globalAlpha = (0.55 + pulse * 0.25) * (c.def.lurks?.ring ?? 1);
    ctx.strokeStyle = foam ? `rgb(${foam[0]},${foam[1]},${foam[2]})` : "#c8f0e8";
    ctx.lineWidth = s;
    ctx.beginPath();
    ctx.ellipse(Math.round(p.x), Math.round(p.y), rx, rx / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** Which of a chunk's water spots lie under (or right by) a bridge or dock, whose deck is
   *  painted over the water they were recorded on; worked out once per chunk. */
  private spotsUnderDecks(spots: Float32Array): Uint8Array {
    let hidden = this.deckSpots.get(spots);
    if (hidden) return hidden;
    hidden = new Uint8Array(Math.ceil(spots.length / SPOT_STRIDE));
    const decks = this.map.data.decks;
    if (decks.length) {
      for (let k = 0; k < spots.length; k += SPOT_STRIDE) {
        const w = screenToWorld(spots[k], spots[k + 1]);
        if (decks.some((d) => deckDistance(d, w.x, w.y) <= DECK_SPOT_MARGIN)) hidden[k / SPOT_STRIDE] = 1;
      }
    }
    this.deckSpots.set(spots, hidden);
    return hidden;
  }

  /**
   * Moving water, drawn over the static ground: glints, streaks drifting with a river's
   * current, and rings spreading on still water. Each spot's timing comes from its position,
   * so neighbours do not move in step.
   */
  private drawWaterOverlays(cam: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const foam = this.landscape.ground?.ramps.foam?.[3];
    const colour = foam ? `rgb(${foam[0]},${foam[1]},${foam[2]})` : "#c8f0e8";
    ctx.fillStyle = colour;
    ctx.strokeStyle = colour;
    ctx.lineWidth = s;
    const t = this.time;
    for (const spots of this.terrain.spots(cam.x - W / 2 / s, cam.y - H / 2 / s, W / s, H / s)) {
      const hidden = this.spotsUnderDecks(spots);
      for (let k = 0; k < spots.length; k += SPOT_STRIDE) {
        if (hidden[k / SPOT_STRIDE]) continue;
        const x = (spots[k] - cam.x) * s + W / 2;
        const y = (spots[k + 1] - cam.y) * s + H / 2;
        if (x < -40 * s || y < -40 * s || x > W + 40 * s || y > H + 40 * s) continue;
        const kind = spots[k + 2];
        const seedI = spots[k] * 0.37 + spots[k + 1] * 1.13;
        const offset = Math.abs(Math.sin(seedI * 12.9898) * 43758.5453) % 1;
        if (kind === SPARKLE) {
          const phase = Math.sin(t * 1.3 + seedI * 12.9898) * Math.sin(t * 0.7 + seedI * 3.1);
          if (phase < 0.75) continue;
          ctx.globalAlpha = Math.min(1, (phase - 0.75) * 4);
          ctx.fillRect(Math.round(x), Math.round(y), (phase > 0.9 ? 3 : 2) * s, s);
        } else if (kind === STREAK) {
          // A short line along the current that drifts downstream and fades in and out.
          const vx = spots[k + 3];
          const vy = spots[k + 4];
          const speed = Math.hypot(vx, vy) || 1;
          const period = Math.min(2.6, 34 / speed);
          const phase = (t / period + offset) % 1;
          const dx = vx / speed;
          const dy = vy / speed;
          const drift = phase * period * speed - 17;
          ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.5;
          for (let i = 0; i < 6; i++) {
            const d = drift + i;
            ctx.fillRect(Math.round(x + dx * d * s), Math.round(y + dy * d * s), s, s);
          }
        } else if (kind === RIPPLE) {
          const phase = (t / 3.4 + offset) % 1;
          if (phase > 0.6) continue;
          const r = (2 + phase * 14) * s;
          ctx.globalAlpha = (1 - phase / 0.6) * 0.45;
          ctx.beginPath();
          ctx.ellipse(Math.round(x), Math.round(y), r, r / 2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  /**
   * In fight mode, the weapon's reach on the ground: the cone a swing would sweep now (aimed
   * as Space would aim it), or a bow's line toward the pointer, with a ring under everyone
   * the blow or arrow would strike.
   */
  private drawReach(cam: Vec2): void {
    const p = this.player;
    if (!p.alive || !p.armed || this.talking || this.menu.open) return;
    const ctx = this.ctx;
    const s = this.scale;
    const shot = this.shotOf(this.hero);
    let victims: Character[];
    ctx.save();
    ctx.lineWidth = Math.max(1, s);
    if (shot) {
      const m = this.aimAt(this.input.mouseX, this.input.mouseY);
      let dir = { x: m.x - p.pos.x, y: m.y - p.pos.y };
      const len = Math.hypot(dir.x, dir.y);
      dir = len > 1e-3 ? { x: dir.x / len, y: dir.y / len } : p.aimDir;
      const path = this.arrowPath(p, dir, shot.range);
      victims = path.victim ? [path.victim] : [];
      const a = this.toCanvas(p.pos.x + dir.x * 0.4, p.pos.y + dir.y * 0.4, cam);
      const b = this.toCanvas(path.end.x, path.end.y, cam);
      ctx.setLineDash([4 * s, 4 * s]);
      ctx.strokeStyle = victims.length ? "rgba(255, 120, 90, 0.75)" : "rgba(255, 240, 190, 0.45)";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!victims.length) {
        // A small cross where the arrow would stop.
        const r = 3 * s;
        ctx.beginPath();
        ctx.moveTo(b.x - r, b.y - r / 2);
        ctx.lineTo(b.x + r, b.y + r / 2);
        ctx.moveTo(b.x + r, b.y - r / 2);
        ctx.lineTo(b.x - r, b.y + r / 2);
        ctx.stroke();
      }
    } else {
      // Mid-swing the blow is already aimed; otherwise Space would snap to the nearest foe.
      const aim = p.isAttacking ? p.aimDir : this.unit(this.autoAim());
      victims = this.meleeVictims(p, aim);
      const a = p.attack;
      const reach = a.range + p.radius;
      const half = ((a.arc / 2) * Math.PI) / 180;
      const base = Math.atan2(aim.y, aim.x);
      const steps = Math.max(6, Math.ceil(a.arc / 8));
      ctx.beginPath();
      const o = this.toCanvas(p.pos.x, p.pos.y, cam);
      ctx.moveTo(o.x, o.y);
      for (let i = 0; i <= steps; i++) {
        const t = base - half + (2 * half * i) / steps;
        const q = this.toCanvas(p.pos.x + Math.cos(t) * reach, p.pos.y + Math.sin(t) * reach, cam);
        ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      const hot = victims.length > 0;
      ctx.fillStyle = hot ? "rgba(255, 110, 80, 0.16)" : "rgba(255, 240, 190, 0.09)";
      ctx.strokeStyle = hot ? "rgba(255, 130, 100, 0.6)" : "rgba(255, 240, 190, 0.35)";
      ctx.fill();
      ctx.stroke();
    }
    // A ring under each creature the blow would land on (one, unless the weapon cleaves).
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
    ctx.strokeStyle = `rgba(255, 90, 60, ${0.65 + 0.3 * pulse})`;
    ctx.lineWidth = Math.max(1.5, 1.5 * s);
    for (const c of victims) {
      const q = this.toCanvas(c.pos.x, c.pos.y, cam);
      const rx = c.radius * HALF_W * s * 1.45;
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, rx, rx / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private unit(v: Vec2): Vec2 {
    const len = Math.hypot(v.x, v.y);
    return len > 1e-6 ? { x: v.x / len, y: v.y / len } : this.player.aimDir;
  }

  // ------------------------------------------------------------ dropped things

  /**
   * Takes a bag square out and drops it on the ground beside the player: a clear, dry spot a
   * little way off, apart from other piles. It lies there until picked up, and is gone when
   * the player leaves the map. Returns a note, or null if the square was empty.
   */
  dropItem(index: number): Note | null {
    const stack = this.hero.bag[index];
    if (!stack) return null;
    const why = this.hero.cannotLose(stack.id);
    if (why) return why;
    const p = this.player.pos;
    let pos: Vec2 | null = null;
    for (let i = 0; i < 24 && !pos; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = DROP_RANGE[0] + this.rng() * (DROP_RANGE[1] - DROP_RANGE[0]);
      const q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
      const c = this.map.nearestClear(q, 0.15);
      if (Math.hypot(c.x - q.x, c.y - q.y) > 0.01 || this.waterDepth(c) > 0) continue;
      if (this.piles.some((o) => Math.hypot(o.pos.x - c.x, o.pos.y - c.y) < 0.45) && i < 16) continue;
      pos = c;
    }
    this.hero.drop(index);
    this.piles.push({ id: stack.id, qty: stack.qty, pos: pos ?? { ...p }, at: this.people.clock });
    this.chests.save();
    return { text: `Dropped ${stack.qty > 1 ? `${stack.qty} ` : ""}${ITEMS[stack.id].name}` };
  }

  /** Picks up a pile, as much of it as the bag holds. */
  private pickUp(pile: Pile): void {
    if (!this.piles.includes(pile)) return;
    const n = this.hero.add(pile.id, pile.qty);
    if (n) this.note({ text: `${n > 1 ? `${n} ` : ""}${ITEMS[pile.id].name}`, color: "#ecd27a" });
    pile.qty -= n;
    if (pile.qty <= 0) this.piles.splice(this.piles.indexOf(pile), 1);
    else this.note({ text: "Bag is full", color: "#ff7a64" });
    this.chests.save();
    if (n) this.syncHero();
  }

  // ------------------------------------------------------------ setting things down

  /** Starts setting a bag square down where the player chooses (right-click in the bag): the
   *  book shuts and the pointer shows where it would go. */
  placeItem(index: number): Note | null {
    const st = this.hero.bag[index];
    if (!st) return null;
    const why = this.hero.cannotLose(st.id);
    if (why) return why;
    if (this.player.mount) return { text: "Get down first" };
    this.cancelPlacing();
    this.closeBook();
    this.placing = { kind: "item", index, id: st.id };
    this.note({ text: `Click where to set down the ${ITEMS[st.id].name.toLowerCase()} · right-click to keep it`, color: "#e8e0c8" });
    return null;
  }

  /** Can the player move this chest? Only their own, at home. */
  movable(prop: Prop): boolean {
    return isChest(prop) && this.map.data.id === HOME_BED.map;
  }

  /** Starts moving the open chest (one of the player's own): it shuts, and is lifted until it
   *  is set down again. */
  private moveChest(): void {
    const open = this.openChest;
    if (!open || !this.movable(open.prop)) return;
    const prop = open.prop;
    this.cancelPlacing();
    this.closeBook();
    lift(this.map, prop);
    this.placing = { kind: "chest", prop, yaw: prop.variant.yaw };
    this.note({ text: "Click where the chest goes · R turns it · right-click to leave it", color: "#e8e0c8" });
  }

  /** Puts back what was being set down: a chest stands where it was. */
  private cancelPlacing(): void {
    const pl = this.placing;
    this.placing = null;
    this.pendingPlace = null;
    if (pl?.kind === "chest" && this.props.includes(pl.prop)) setDown(this.map, pl.prop, pl.prop.pos);
  }

  /** Whether the thing being set down could go at a spot. */
  private placeFits(at: Vec2): boolean {
    const pl = this.placing;
    if (!pl || !this.map.contains(at.x, at.y) || this.waterDepth(at) > 0) return false;
    if (pl.kind === "item") return this.map.isClear(at.x, at.y, 0.12);
    // A chest: clear under its whole box, off the player, and not in a doorway.
    const box = pl.prop.asset.meta.collision_box ?? [0.6, 0.6];
    for (const [u, v] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const o = yawOffset((u * box[0]) / 2, (v * box[1]) / 2, pl.yaw);
      const x = at.x + o.x;
      const y = at.y + o.y;
      if (!this.map.contains(x, y) || !this.map.isClear(x, y, 0.04)) return false;
    }
    const p = this.player.pos;
    if (Math.hypot(p.x - at.x, p.y - at.y) < this.player.radius + Math.max(...box) / 2) return false;
    return !this.map.data.doors.some((d) => Math.hypot(d.x - at.x, d.y - at.y) < 1.2);
  }

  /** Sets the thing down at a spot, or walks there first if it is out of reach. */
  private placeAt(at: Vec2): void {
    const pl = this.placing;
    if (!pl) return;
    if (!this.placeFits(at)) {
      this.note({ text: pl.kind === "chest" ? "The chest won't go there" : "It won't lie there", color: "#ff7a64" });
      return;
    }
    const p = this.player.pos;
    if (Math.hypot(at.x - p.x, at.y - p.y) > PLACE_REACH) {
      // Walk up to it: to the spot itself for a thing, beside it for a chest.
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      const stand = pl.kind === "chest" ? { x: at.x + ((p.x - at.x) / d) * 1.1, y: at.y + ((p.y - at.y) / d) * 1.1 } : at;
      this.moveTo(this.map.nearestClear(stand, this.player.radius), true);
      this.pendingPlace = { ...at };
      return;
    }
    this.placing = null;
    if (pl.kind === "chest") {
      const from = { ...pl.prop.pos };
      const before = pl.prop.variant;
      setDown(this.map, pl.prop, at, pl.yaw);
      this.terrain.refresh(pl.prop, before, from);
      this.chests.move(this.map.data.id, pl.prop.id!, { x: at.x, y: at.y, yaw: pl.yaw });
      this.chests.save();
      return;
    }
    // The stack, from where it is in the bag now (it may have moved since).
    const h = this.hero;
    const i = h.bag[pl.index]?.id === pl.id ? pl.index : h.bag.findIndex((st) => st?.id === pl.id);
    const st = h.bag[i];
    if (!st) return;
    const why = h.cannotLose(st.id);
    if (why) return this.note(why);
    h.drop(i);
    const same = this.piles.find((o) => o.id === st.id && Math.hypot(o.pos.x - at.x, o.pos.y - at.y) < 0.2);
    if (same) same.qty += st.qty;
    else this.piles.push({ id: st.id, qty: st.qty, pos: { ...at }, at: this.people.clock });
    this.chests.save();
    this.syncHero();
    this.saveHero();
    this.note({ text: `Set down ${st.qty > 1 ? `${st.qty} ` : ""}${ITEMS[st.id].name}`, color: "#e8e0c8" });
  }

  /** What is being set down, under the pointer: the item's icon, or the chest itself, pale,
   *  ringed green where it can go and red where it can't. */
  private drawPlacing(cam: Vec2): void {
    const pl = this.placing;
    if (!pl) return;
    const at = this.pendingPlace ?? this.mouseToWorld(this.input.mouseX, this.input.mouseY);
    const ok = this.placeFits(at);
    const ctx = this.ctx;
    const s = this.scale;
    const c = this.toCanvas(at.x, at.y, cam);
    ctx.strokeStyle = ok ? "rgba(140, 230, 120, 0.85)" : "rgba(255, 110, 90, 0.85)";
    ctx.lineWidth = Math.max(1, 1.5 * s);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 22 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (pl.kind === "chest") {
      const v = pl.prop.asset.meta.variants.find((o) => o.seed === pl.prop.variant.seed && o.state === pl.prop.variant.state && o.yaw === pl.yaw) ?? pl.prop.variant;
      this.drawProp({ ...pl.prop, pos: at, variant: v, alpha: ok ? 0.7 : 0.4 }, cam);
      return;
    }
    const img = this.iconImage(pl.id);
    const size = PILE_SIZE * s * 1.3;
    if (img) {
      ctx.globalAlpha = ok ? 0.85 : 0.45;
      ctx.drawImage(img, Math.round(c.x - size / 2), Math.round(c.y - size * 0.9), Math.round(size), Math.round(size));
      ctx.globalAlpha = 1;
    }
  }

  /** The pile under the pointer (the nearest, as they are small), if any. */
  private pickPile(cssX: number, cssY: number): Pile | null {
    const mx = cssX * this.dpr;
    const my = cssY * this.dpr;
    const cam = this.camScreen();
    const size = PILE_SIZE * this.scale;
    let best: Pile | null = null;
    let near = Math.max(size * 0.75, 8 * this.dpr);
    for (const pile of this.piles) {
      const at = this.toCanvas(pile.pos.x, pile.pos.y, cam);
      const d = Math.hypot(mx - at.x, my - (at.y - size * 0.4));
      if (d < near) {
        near = d;
        best = pile;
      }
    }
    return best;
  }

  /** An item's icon as an image to draw on the canvas (made once, from its SVG). */
  private iconImage(id: string): HTMLImageElement | null {
    let img = this.iconImages.get(id);
    if (!img) {
      const def = ITEMS[id];
      if (!def) return null;
      img = new Image();
      const svg = iconSvg(def.icon, def.tint).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" ');
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      this.iconImages.set(id, img);
    }
    return img.complete && img.naturalWidth ? img : null;
  }

  /** Piles on the ground: each its item's icon on a small shadow, the one under the pointer
   *  brighter and named. */
  private drawPiles(cam: Vec2): void {
    if (!this.piles.length) return;
    const ctx = this.ctx;
    const s = this.scale;
    const d = this.dpr;
    const size = PILE_SIZE * s;
    const sorted = [...this.piles].sort((a, b) => a.pos.x + a.pos.y - (b.pos.x + b.pos.y));
    for (const pile of sorted) {
      const at = this.toCanvas(pile.pos.x, pile.pos.y, cam);
      if (at.x < -size || at.y < -size || at.x > this.canvas.width + size || at.y > this.canvas.height + size) continue;
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.ellipse(at.x, at.y, size * 0.5, size * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      const img = this.iconImage(pile.id);
      const hover = pile === this.hoveredPile;
      if (img) {
        if (hover) ctx.filter = "brightness(1.35)";
        ctx.drawImage(img, Math.round(at.x - size / 2), Math.round(at.y - size * 0.9), Math.round(size), Math.round(size));
        ctx.filter = "none";
      }
      if (hover) {
        ctx.font = `bold ${11 * d}px monospace`;
        ctx.textAlign = "center";
        this.outlinedText(`${ITEMS[pile.id].name}${pile.qty > 1 ? ` ×${pile.qty}` : ""}`, at.x, at.y - size - 4 * d, "#f3ead0");
      }
    }
  }

  private drawMarker(cam: Vec2): void {
    if (!this.marker) return;
    const ctx = this.ctx;
    const p = this.toCanvas(this.marker.pos.x, this.marker.pos.y, cam);
    const k = 1 - this.marker.t / 0.6;
    const r = (6 + 10 * k) * this.scale;
    ctx.strokeStyle = `rgba(255, 240, 190, ${k})`;
    ctx.lineWidth = Math.max(1, this.scale);
    ctx.beginPath();
    ctx.moveTo(p.x - r, p.y);
    ctx.lineTo(p.x, p.y - r / 2);
    ctx.lineTo(p.x + r, p.y);
    ctx.lineTo(p.x, p.y + r / 2);
    ctx.closePath();
    ctx.stroke();
  }

  private drawDebug(cam: Vec2): void {
    const ctx = this.ctx;
    ctx.lineWidth = 1;
    // Water tiles.
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    for (let ty = 0; ty < this.map.size; ty++) {
      for (let tx = 0; tx < this.map.size; tx++) {
        if (this.map.tileAt(tx, ty) !== 1) continue;
        const a = this.toCanvas(tx, ty, cam);
        const b = this.toCanvas(tx + 1, ty, cam);
        const c = this.toCanvas(tx + 1, ty + 1, cam);
        const d = this.toCanvas(tx, ty + 1, cam);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.closePath();
        ctx.stroke();
      }
    }
    // Aggro / leash rings and the player's path.
    const ring = (centre: Vec2, r: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const p = this.toCanvas(centre.x + Math.cos(a) * r, centre.y + Math.sin(a) * r, cam);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    };
    for (let ty = 0; ty < this.map.size; ty++) {
      for (let tx = 0; tx < this.map.size; tx++) {
        for (const o of this.map.blockersIn(tx, ty)) {
          if (o.kind === "circle") {
            if (Math.floor(o.x) === tx && Math.floor(o.y) === ty) ring(o, o.r, "rgba(255,255,255,0.6)");
            continue;
          }
          let corners: number[][];
          if (o.kind === "turned") {
            if (Math.floor(o.x) !== tx || Math.floor(o.y) !== ty) continue; // once per box
            const u = [o.ux * o.hu, o.uy * o.hu];
            const v = [-o.uy * o.hv, o.ux * o.hv];
            corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => [o.x + u[0] * a + v[0] * b, o.y + u[1] * a + v[1] * b]);
          } else {
            if (Math.floor(o.x0) !== tx || Math.floor(o.y0) !== ty) continue; // once per box
            corners = [[o.x0, o.y0], [o.x1, o.y0], [o.x1, o.y1], [o.x0, o.y1], [o.x0, o.y0]];
          }
          ctx.strokeStyle = "rgba(255,255,255,0.6)";
          ctx.beginPath();
          for (const [x, y] of corners) {
            const q = this.toCanvas(x, y, cam);
            ctx.lineTo(q.x, q.y);
          }
          ctx.stroke();
        }
      }
    }
    for (const n of this.npcs) {
      if (!n.c.alive) continue;
      ring(n.c.pos, n.c.def.aggroRadius, "rgba(255,80,80,0.5)");
      if (n.c.def.animal?.temperament === "skittish") ring(n.c.pos, n.c.def.animal.fleeRadius, "rgba(120,255,140,0.4)");
      ring(n.home, n.c.def.leashRadius, "rgba(255,200,80,0.25)");
    }
    const p = this.player;
    ring(p.pos, p.attack.range + p.radius, "rgba(120,200,255,0.7)");
    if (this.playerPath) {
      ctx.strokeStyle = "rgba(255,255,120,0.8)";
      ctx.beginPath();
      let q = this.toCanvas(p.pos.x, p.pos.y, cam);
      ctx.moveTo(q.x, q.y);
      for (const wp of this.playerPath) {
        q = this.toCanvas(wp.x, wp.y, cam);
        ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
    }
  }

  private drawOverheadBars(cam: Vec2): void {
    const ctx = this.ctx;
    const d = this.dpr;
    for (const n of this.npcs) {
      const c = n.c;
      if (!c.alive || c.hidden || c.lurk > 0.6) continue;
      const focused = c === this.hovered || c === this.attackTarget;
      const ailing = c.ailing;
      if (c.hp >= c.maxHp && !focused && !ailing.length) continue;
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      const w = 40 * d;
      const h = 5 * d;
      const x = Math.round(p.x - w / 2);
      const y = Math.round(p.y - c.def.pickBox[1] * this.scale - 10 * d);
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(x - d, y - d, w + 2 * d, h + 2 * d);
      ctx.fillStyle = "#3b0d0d";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = c.ailments.poison ? "#5fa83a" : "#d8463a";
      ctx.fillRect(x, y, Math.round((w * c.hp) / c.maxHp), h);
      // A pip under the bar for each ailment on it.
      ailing.forEach((a, k) => {
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(x + k * 6 * d - d, y + h + d, 6 * d, 6 * d);
        ctx.fillStyle = AILMENTS[a].tint;
        ctx.fillRect(x + k * 6 * d, y + h + 2 * d, 4 * d, 4 * d);
      });
      if (focused) {
        ctx.font = `bold ${12 * d}px monospace`;
        ctx.textAlign = "center";
        // Someone who talks goes by their name from the first sight of them, coloured by
        // what they think of the player once met.
        const known = n.who && this.people.all[n.who.id];
        if (n.who) this.outlinedText(n.who.def.name, p.x, y - 5 * d, known && known.talks > 0 ? opinionWord(known.opinion).color : "#f3ead0");
        else this.outlinedText(c.def.name, p.x, y - 5 * d, "#f3ead0");
      }
    }
  }

  /** What members say, in a small box over their heads, wrapped to a few words a line. */
  private drawBarks(cam: Vec2): void {
    const ctx = this.ctx;
    const d = this.dpr;
    ctx.font = `${12 * d}px Georgia, serif`;
    ctx.textAlign = "center";
    for (const b of this.barks) {
      const c = b.c;
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      const lines: string[] = [];
      for (const word of b.text.split(" ")) {
        const last = lines[lines.length - 1];
        if (last !== undefined && ctx.measureText(`${last} ${word}`).width < 200 * d) lines[lines.length - 1] = `${last} ${word}`;
        else lines.push(word);
      }
      const lh = 15 * d;
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 14 * d;
      const h = lines.length * lh + 8 * d;
      const x = Math.round(p.x - w / 2);
      const y = Math.round(p.y - c.def.pickBox[1] * this.scale - 22 * d - h);
      ctx.globalAlpha = Math.min(1, (BARK_TIME - b.t) * 2, b.t * 6);
      ctx.fillStyle = "rgba(20,15,10,0.85)";
      ctx.strokeStyle = "#7a5a38";
      ctx.lineWidth = d;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4 * d);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();  // the tail, down toward the speaker
      ctx.moveTo(p.x - 5 * d, y + h);
      ctx.lineTo(p.x, y + h + 6 * d);
      ctx.lineTo(p.x + 5 * d, y + h);
      ctx.fill();
      ctx.fillStyle = "#f3ead0";
      lines.forEach((l, i) => ctx.fillText(l, p.x, y + 4 * d + lh * (i + 0.78)));
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Smoke from every chimney: puffs that rise, swell, drift downwind and thin out. Each
   * puff's state follows from the clock alone (its age is the time since it left the flue,
   * looping), so nothing is stored; a chimney's place in the world varies its rhythm. Puffs
   * are snapped to whole sprite pixels, so they sit with the pixel art when zoomed in.
   */
  private drawSmoke(cam: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    const up = PIXELS_PER_METER * SMOKE_UP * s;  // screen pixels per metre of height
    const px = (v: number) => Math.round(v / s) * s;
    const W = this.canvas.width;
    const H = this.canvas.height;
    for (const prop of this.props) {
      for (const c of chimneyPoints(prop.asset, prop.variant, prop.pos)) {
        const base = this.toCanvas(c.x, c.y, cam);
        base.y -= c.z * up;
        if (base.x < -200 * s || base.x > W + 200 * s || base.y < -50 * s || base.y > H + 250 * s) continue;
        const seed = (c.x * 12.9898 + c.y * 78.233) % 1;
        for (let i = 0; i < SMOKE_PUFFS; i++) {
          const life = SMOKE_LIFE * (0.85 + 0.3 * (((i * 0.618 + seed) % 1 + 1) % 1));
          const age = (((this.time + (i / SMOKE_PUFFS) * SMOKE_LIFE + seed * 7) % life) + life) % life / life;
          const rise = age * SMOKE_RISE;
          const sway = Math.sin(this.time * 0.9 + i * 1.7 + seed * 6) * 0.12 * age;
          const drift = SMOKE_WIND * Math.pow(age, 1.6) + sway;
          const r = (0.12 + 0.42 * Math.pow(age, 0.7)) * PIXELS_PER_METER * s;
          const alpha = 0.7 * Math.min(1, age * 8) * Math.pow(1 - age, 1.2);
          if (alpha < 0.02) continue;
          const x = px(base.x + drift * PIXELS_PER_METER * s);
          const y = px(base.y - rise * up);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = "#6f6b70";  // the shaded underside
          ctx.beginPath();
          ctx.arc(x + r * 0.15, y + r * 0.2, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#b9b4ad";
          ctx.beginPath();
          ctx.arc(x - r * 0.1, y - r * 0.12, r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Arrows in flight: a shaft with a pale head, at shoulder height. */
  /** A toad's tongue (AttackDef.pull) while its clip is gaping: shot out along its aim to
   *  whoever is first in the way, or its full reach, and drawn back. */
  private drawTongues(cam: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    for (const c of this.characters) {
      const a = c.attack;
      if (!c.alive || !a.pull || !c.isAttacking) continue;
      const t = c.anim.time / c.anim.duration();
      const out = t < 0.3 ? 0 : t < 0.45 ? (t - 0.3) / 0.15 : t < 0.6 ? 1 : t < 0.72 ? 1 - (t - 0.6) / 0.12 : 0;
      if (out <= 0) continue;
      const reach = a.range + c.radius;
      const path = this.arrowPath(c, c.aimDir, reach);
      const len = Math.hypot(path.end.x - c.pos.x, path.end.y - c.pos.y) * out;
      const from = { x: c.pos.x + c.aimDir.x * c.radius * 0.8, y: c.pos.y + c.aimDir.y * c.radius * 0.8 };
      const to = { x: c.pos.x + c.aimDir.x * Math.max(c.radius * 0.8, len), y: c.pos.y + c.aimDir.y * Math.max(c.radius * 0.8, len) };
      const up = 0.3 * PIXELS_PER_METER * SMOKE_UP * s;
      const p0 = this.toCanvas(from.x, from.y, cam);
      const p1 = this.toCanvas(to.x, to.y, cam);
      // A toad's pink tongue, or a lurker's tentacle: thick, mud-coloured, pale beneath,
      // tapering, with a curled tip, and bowed a little as it whips out.
      const tentacle = a.reach === "tentacle";
      const look = tentacle
        ? { edge: "#1a1a10", body: "#4a4a2e", tip: "#b49a84", w: 10, inner: 6.4, end: 3.2 }
        : { edge: "#2a1414", body: "#c86a72", tip: "#d8808a", w: 6, inner: 3.6, end: 3.6 };
      const y0 = p0.y - up * (tentacle ? 0.4 : 1);
      const y1 = p1.y - up * (tentacle ? 0.2 : 0.6);
      const bow = tentacle ? (1 - out) * 10 * s + 4 * s : 0;
      const mx = (p0.x + p1.x) / 2;
      const my = (y0 + y1) / 2 - bow;
      ctx.lineCap = "round";
      for (const [color, width] of [[look.edge, look.w], [look.body, look.inner]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * s;
        ctx.beginPath();
        ctx.moveTo(p0.x, y0);
        ctx.quadraticCurveTo(mx, my, p1.x, y1);
        ctx.stroke();
      }
      ctx.fillStyle = look.tip;
      ctx.beginPath();
      ctx.arc(p1.x, y1, look.end * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawArrows(cam: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    const up = ARROW_HEIGHT * PIXELS_PER_METER * SMOKE_UP * s;
    for (const a of this.arrows) {
      if (a.missile === "boulder") {
        // A rough grey stone tumbling through the air, higher in mid-flight.
        const at = this.toCanvas(a.pos.x, a.pos.y, cam);
        const r = 0.22 * HALF_W * s * 1.2;
        const spin = this.time * 9;
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.beginPath();
        ctx.ellipse(at.x, at.y, r, r / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(at.x, at.y - up * 1.4);
        ctx.rotate(spin);
        ctx.fillStyle = "#1a1816";
        ctx.fillRect(-r - s, -r * 0.8 - s, 2 * r + 2 * s, 1.6 * r + 2 * s);
        ctx.fillStyle = "#7a766e";
        ctx.fillRect(-r, -r * 0.8, 2 * r, 1.6 * r);
        ctx.fillStyle = "#a29d92";
        ctx.fillRect(-r, -r * 0.8, r, 0.8 * r);
        ctx.restore();
        continue;
      }
      const head = this.toCanvas(a.pos.x, a.pos.y, cam);
      const tail = this.toCanvas(a.pos.x - a.dir.x * ARROW_LENGTH, a.pos.y - a.dir.y * ARROW_LENGTH, cam);
      head.y -= up;
      tail.y -= up;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#1a120c";
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();
      ctx.strokeStyle = "#a07848";
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();
      const tip = 0.18;  // the head and the fletching, as shares of the length
      ctx.strokeStyle = "#c9ccc8";
      ctx.beginPath();
      ctx.moveTo(head.x + (tail.x - head.x) * tip, head.y + (tail.y - head.y) * tip);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();
      ctx.strokeStyle = "#e8e0c8";
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(tail.x + (head.x - tail.x) * tip, tail.y + (head.y - tail.y) * tip);
      ctx.stroke();
    }
  }

  private drawFloaters(cam: Vec2): void {
    const ctx = this.ctx;
    const d = this.dpr;
    ctx.textAlign = "center";
    for (const f of this.floaters) {
      if (f.t < 0) continue;  // a note waiting its turn
      const p = this.toCanvas(f.pos.x, f.pos.y, cam);
      const rise = f.t * 40 * d + 60 * this.scale;
      ctx.globalAlpha = Math.min(1, (1.1 - f.t) * 3);
      ctx.font = `bold ${(f.big ? 18 : 14) * d}px monospace`;
      this.outlinedText(f.text, p.x, p.y - rise, f.color);
    }
    ctx.globalAlpha = 1;
  }

  /** Black over everything while changing maps: fading out, loading, fading in. */
  // ------------------------------------------------------------ the hotbar

  /** Uses a hotbar square: eats or drinks one of its item from the bag, or casts its spell.
   *  From a key, a spell with a target is aimed at the mouse pointer; from a click on the
   *  square, it waits for a click on the target. */
  private useHotbar(i: number, fromKey: boolean): void {
    const e = this.hero.hotbar[i];
    const p = this.player;
    if (!e || !p.alive) return;
    if (e.kind === "spell") {
      if (this.book.open) return;  // the game is paused: spells wait
      if (fromKey) {
        const inp = this.input;
        this.aiming = null;
        this.castSpell(e.id, this.mouseToWorld(inp.mouseX, inp.mouseY), this.pick(inp.mouseX, inp.mouseY), i);
      } else this.castOrAim(e.id, i);
      return;
    }
    const name = ITEMS[e.id]?.name ?? e.id;
    const at = this.hero.bag.findIndex((st) => st?.id === e.id);
    if (at < 0) {
      this.note({ text: `No ${name} left`, color: "#c9b994" });
      return;
    }
    const r = this.hero.consume(at, p.hp, p.ailing);
    if (r.used) this.hotbar.flash(i);
    p.hp = r.hp;
    p.cure(...r.cured);
    if (r.note) this.note(r.note);
    this.syncHero();
  }

  /** The hotbar shows over play and under the book (to drag things onto it), not over a
   *  conversation, a trade window, the menu or a fall. */
  private updateHotbar(): void {
    const over = this.dialogue.open || this.shopWindow.open || this.bankWindow.open || this.giftWindow.open
      || this.menu.open || !!this.sleep || !this.player?.alive;
    if (over || this.book.open) this.aiming = null;
    this.hotbar.update(this.canvas, !over);
  }

  // ------------------------------------------------------------ magic

  /** A spell from a click (the hotbar or the book): cast at once if it needs no target,
   *  otherwise wait for a click on one (a second click on its square puts it away). */
  private castOrAim(id: SpellId, index: number | null): void {
    if (this.aiming?.spell === id) {
      this.aiming = null;
      return;
    }
    this.aiming = null;
    if (SPELLS[id].target === "self") {
      this.castSpell(id, null, null, index);
      return;
    }
    // Not worth aiming what cannot be cast.
    const why = this.castBlock(id);
    if (why) this.note({ text: why, color: "#c9b994" });
    else this.aiming = { spell: id, index };
  }

  /** Why the player cannot cast a spell now (the book, ME, a horse, the wait), or null. */
  private castBlock(id: SpellId): string | null {
    const p = this.player;
    if (!p.alive) return "You have fallen";
    if (p.mount) return "Get down to cast (X)";
    const why = cannotCast(this.hero, id);
    if (why) return why;
    const wait = this.spellWait[id]?.left ?? 0;
    return wait > 0 ? `${SPELLS[id].name} is not ready (${wait.toFixed(1)}s)` : null;
  }

  /**
   * Casts a spell: at the point `at` (a bolt flies toward it), on the creature `on` (or the
   * one nearest the point), or on the player. Spends its ME, which is practice toward a
   * deeper pool, and starts its wait.
   */
  private castSpell(id: SpellId, at: Vec2 | null, on: Character | null, index: number | null): void {
    const def = SPELLS[id];
    const p = this.player;
    const why = this.castBlock(id);
    if (why) {
      this.note({ text: why, color: "#c9b994" });
      return;
    }
    const e = def.effect;
    const power = spellPower(this.hero, id);
    const scale = (d: [number, number]): [number, number] => [Math.round(d[0] * power), Math.round(d[1] * power)];
    let victim: Character | null = null;
    if (def.target === "creature") {
      const range = "range" in e ? e.range : 10;
      // Soothing and befriending are for animals; anything else (binding) for whoever can be struck.
      const beasts = e.kind === "soothe" || e.kind === "befriend";
      const fits = (c: Character) => this.canHit(p, c, true) && (!beasts || (!!c.def.animal && !this.npcOf(c)?.who && !this.npcOf(c)?.summoned));
      victim = on && (fits(on) || (beasts && this.canHit(p, on, true))) ? on : at ? this.nearestTarget(at, 1.5, beasts ? fits : undefined) : null;
      if (victim && beasts && !fits(victim)) {
        this.note({ text: `${def.name}: ${victim.faction === "monster" ? "monsters do not listen" : "only for animals"}`, color: "#c9b994" });
        return;
      }
      if (!victim) {
        this.note({ text: `${def.name}: no one there to cast it on`, color: "#c9b994" });
        return;
      }
      if (this.dist(victim, p) > range + victim.radius) {
        this.note({ text: `${def.name}: too far (${range} m)`, color: "#c9b994" });
        return;
      }
    }
    if (def.target !== "self") {
      const to = victim?.pos ?? at!;
      p.face({ x: to.x - p.pos.x, y: to.y - p.pos.y });
    }
    if (this.work) this.stopWork();
    const up = this.hero.spendMe(def.cost);
    const learnt = this.hero.practiseSchools(id);
    this.people.journal.cast(id);
    this.spellWait[id] = { left: def.cooldown, of: def.cooldown };
    if (index !== null) this.hotbar.flash(index);
    // A glow at the hands as the words are said.
    const hand = { x: p.pos.x + p.aimDir.x * 0.35, y: p.pos.y + p.aimDir.y * 0.35 };
    this.bursts.push({ pos: hand, radius: 0.35, height: 1.15, color: def.tint, t: 0, life: 0.3 });

    const kind = spellKind(id);
    switch (e.kind) {
      case "bolt": {
        // At the creature clicked or under the pointer (see aimAt), else the ground there; a
        // volley fans out about that line.
        const to = on && this.canHit(p, on, true) ? on.pos : at!;
        const aim = Math.atan2(to.y - p.pos.y, to.x - p.pos.x);
        const n = e.count ?? 1;
        for (let i = 0; i < n; i++) {
          const a = aim + (((i - (n - 1) / 2) * (e.spread ?? 0)) * Math.PI) / 180;
          this.launchBolt(p, { x: Math.cos(a), y: Math.sin(a) }, e, power, kind);
        }
        p.sinceCombat = 0;
        break;
      }
      case "bind": {
        const v = victim!;
        v.rooted = Math.max(v.rooted, e.seconds);
        this.bursts.push({ pos: { ...v.pos }, radius: v.radius * 1.8, height: 0, color: def.tint, t: 0, life: 0.6, ring: true });
        this.hit(p, v, { damage: scale(e.damage), knockback: 0, magic: true, kind });
        p.sinceCombat = 0;
        break;
      }
      case "curse": {
        const v = victim!;
        this.bursts.push({ pos: { ...v.pos }, radius: v.radius * 1.8, height: 0.6, color: def.tint, t: 0, life: 0.6 });
        this.hit(p, v, { damage: scale(e.damage), knockback: 0, magic: true, kind });
        if (v.alive) this.inflict(v, { ...e.inflicts, seconds: e.inflicts.seconds * power }, p);
        p.sinceCombat = 0;
        break;
      }
      case "heal": {
        const hp = Math.round(e.hp * power);
        const heal = (c: Character, kit: Hero | null) => {
          if (!c.alive) return 0;
          if (e.cures) c.cure(...e.cures);
          if (e.over) {
            kit?.eat(hp, e.over);
            return hp;
          }
          const before = c.hp;
          c.hp = Math.min(c.maxHp, c.hp + hp);
          return c.hp - before;
        };
        const got = heal(p, this.hero);
        this.bursts.push({ pos: { ...p.pos }, radius: e.party ?? 0.9, height: e.party ? 0 : 0.9, color: def.tint, t: 0, life: 0.7, ring: !!e.party });
        if (e.party) {
          for (const n of [...this.members, ...this.allies]) {
            if (this.dist(n.c, p) > e.party) continue;
            if (heal(n.c, n.kit ?? null) > 0) this.floaters.push({ pos: { ...n.c.pos }, text: `+${hp}`, color: "#7fdc6a", t: 0, big: false });
          }
        }
        this.note({ text: got > 0 ? `+${Math.round(got)} HP${e.over ? ` over ${e.over}s` : ""}` : e.cures ? "Cleansed" : "Already at full health", color: "#7fdc6a" });
        break;
      }
      case "light":
        this.wisp = e.seconds * power;
        this.wispRadius = e.radius;
        this.bursts.push({ pos: { ...p.pos }, radius: 0.6, height: 1.9, color: def.tint, t: 0, life: 0.6 });
        break;
      case "blast": {
        this.bursts.push({ pos: { ...p.pos }, radius: e.radius, height: 0, color: def.tint, t: 0, life: 0.45, ring: true });
        this.burnWebs(p.pos, e.radius, kind);
        this.shake = Math.max(this.shake, 0.25);
        for (const c of [...this.characters]) {
          if (!this.canHit(p, c, true) || this.dist(c, p) > e.radius + c.radius) continue;
          this.hit(p, c, { damage: scale(e.damage), knockback: e.knockback, magic: true, kind });
          if (e.inflicts && c.alive && this.rng() < e.inflicts.chance) this.inflict(c, e.inflicts, p);
        }
        p.sinceCombat = 0;
        break;
      }
      case "area": {
        const spot = this.within(p.pos, at!, e.range);
        this.bursts.push({ pos: spot, radius: e.radius, height: 0, color: e.color, t: 0, life: 0.6, ring: true });
        this.bursts.push({ pos: spot, radius: e.radius * 0.7, height: 1.2, color: e.color, t: 0, life: 0.5 });
        this.burnWebs(spot, e.radius, kind);
        this.shake = Math.max(this.shake, e.radius > 3 ? 0.3 : 0.15);
        for (const c of [...this.characters]) {
          if (!this.canHit(p, c, true) || Math.hypot(c.pos.x - spot.x, c.pos.y - spot.y) > e.radius + c.radius) continue;
          this.hit(p, c, { damage: scale(e.damage), knockback: e.knockback, magic: true, kind });
          if (e.inflicts && c.alive && this.rng() < e.inflicts.chance) this.inflict(c, e.inflicts, p);
        }
        p.sinceCombat = 0;
        break;
      }
      case "soothe": {
        const calm = (v: Character) => {
          const brain = this.brains.get(v);
          if (!(brain instanceof AnimalBrain)) return;
          brain.soothe(e.seconds * power);
          this.bursts.push({ pos: { ...v.pos }, radius: v.radius * 2, height: 0, color: def.tint, t: 0, life: 0.8, ring: true });
          this.floaters.push({ pos: { ...v.pos }, text: "Soothed", color: def.tint, t: 0, big: false });
        };
        if (e.radius) {
          this.bursts.push({ pos: { ...p.pos }, radius: e.radius, height: 0, color: def.tint, t: 0, life: 0.8, ring: true });
          for (const n of this.npcs) if (n.c.alive && !n.who && !n.summoned && n.c.def.animal && this.dist(n.c, p) <= e.radius) calm(n.c);
        } else calm(victim!);
        break;
      }
      case "buff":
        this.hero.bless(id, e.charm, e.seconds * power);
        this.bursts.push({ pos: { ...p.pos }, radius: 0.9, height: 0.9, color: def.tint, t: 0, life: 0.7 });
        this.note({ text: def.name, color: def.tint });
        this.syncHero();
        break;
      case "summon":
        void this.summon(e.sheet, e.count, e.seconds * power, def.tint);
        break;
      case "befriend":
        this.befriend(victim!, e.seconds * power, def.tint);
        break;
      case "fear": {
        this.bursts.push({ pos: { ...p.pos }, radius: e.radius, height: 0, color: def.tint, t: 0, life: 0.6, ring: true });
        this.shake = Math.max(this.shake, 0.2);
        for (const n of this.npcs) {
          if (!n.c.alive || n.c.faction !== "monster" || this.dist(n.c, p) > e.radius || !(n.brain instanceof Brain)) continue;
          if (n.c.maxHp >= FEARLESS_HP) {
            this.floaters.push({ pos: { ...n.c.pos }, text: "Unmoved", color: "#a8a49a", t: 0, big: false });
            continue;
          }
          n.brain.frighten(e.seconds * power);
          this.floaters.push({ pos: { ...n.c.pos }, text: "Afraid", color: def.tint, t: 0, big: false });
        }
        break;
      }
      case "blink": {
        const from = { ...p.pos };
        const to = this.blinkTo(this.within(p.pos, at!, e.range));
        this.bursts.push({ pos: from, radius: 0.7, height: 1, color: def.tint, t: 0, life: 0.5 });
        p.pos = to;
        this.playerPath = null;
        this.attackTarget = null;
        this.bursts.push({ pos: { ...to }, radius: 0.7, height: 1, color: def.tint, t: 0, life: 0.5 });
        break;
      }
      case "fetch": {
        const v = victim!;
        this.bursts.push({ pos: { ...v.pos }, radius: v.radius * 1.8, height: 0.6, color: def.tint, t: 0, life: 0.6 });
        if (v.maxHp >= FEARLESS_HP) this.floaters.push({ pos: { ...v.pos }, text: "Too great to move", color: "#a8a49a", t: 0, big: false });
        else if (!this.shrugs(v, "grab")) this.pullToward(v, p, e.metres);
        this.brains.get(v)?.provoke(p);
        p.sinceCombat = 0;
        break;
      }
    }
    for (const n of learnt) this.note(n);
    if (up) this.note(up);
  }

  /** Looses a spell's bolt from `from` along `dir` (a unit vector), its damage scaled by
   *  `power`: a cast, or a shot from a charged staff or wand. */
  private launchBolt(from: Character, dir: Vec2, e: Extract<SpellEffect, { kind: "bolt" }>, power: number, kind: DamageKind): void {
    this.bolts.push({
      pos: { x: from.pos.x + dir.x * 0.4, y: from.pos.y + dir.y * 0.4 }, dir: { ...dir }, speed: e.speed, left: e.range, from, kind,
      damage: [Math.max(1, Math.round(e.damage[0] * power)), Math.max(1, Math.round(e.damage[1] * power))],
      knockback: e.knockback, color: e.color, size: e.size, burst: e.burst, hold: e.hold,
      inflicts: e.inflicts, chain: e.chain, pierce: e.pierce, struck: e.pierce ? new Set() : undefined,
    });
  }

  /** A spot toward `to` from `from`, no further than `range` metres. */
  private within(from: Vec2, to: Vec2, range: number): Vec2 {
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    if (d <= range) return { ...to };
    return { x: from.x + ((to.x - from.x) * range) / d, y: from.y + ((to.y - from.y) * range) / d };
  }

  /** Where a Blink toward `to` lands: the furthest clear, dry spot along the line from the
   *  player with nothing solid between. */
  private blinkTo(to: Vec2): Vec2 {
    const p = this.player;
    const d = Math.hypot(to.x - p.pos.x, to.y - p.pos.y);
    let best = { ...p.pos };
    for (let t = 0.25; t <= d; t += 0.25) {
      const q = { x: p.pos.x + ((to.x - p.pos.x) * t) / d, y: p.pos.y + ((to.y - p.pos.y) * t) / d };
      if (!this.map.contains(q.x, q.y) || this.map.blocksArrow(q.x, q.y)) break;
      if (this.map.isClear(q.x, q.y, p.radius) && this.waterDepth(q) < BLINK_DEPTH) best = q;
    }
    return best;
  }

  /** Calls creatures of a kind to the player's side for a while (a summoning spell). */
  private async summon(key: SheetKey, count: number, seconds: number, tint: string): Promise<void> {
    const map = this.map;
    await this.sheet(key);
    if (this.map !== map || !this.player.alive) return;
    const p = this.player;
    for (let i = 0; i < count; i++) {
      const a = Math.atan2(-p.aimDir.y, -p.aimDir.x) + (i - (count - 1) / 2) * 0.9;
      const spot = this.map.nearestClear({ x: p.pos.x + Math.cos(a) * 1.6, y: p.pos.y + Math.sin(a) * 1.6 }, DEFS[key].radius);
      const npc = this.makeNpc(key, spot);
      npc.c.age = 0;
      this.npcs.push(npc);
      this.toAlly(npc, seconds);
      this.bursts.push({ pos: { ...spot }, radius: 0.9, height: 0.5, color: tint, t: 0, life: 0.7 });
    }
  }

  /** An animal won over (Beast Friend): it fights at the player's side for a while. */
  private befriend(c: Character, seconds: number, tint: string): void {
    const npc = this.npcOf(c);
    if (!npc) return;
    if (c.maxHp >= FEARLESS_HP) {
      this.floaters.push({ pos: { ...c.pos }, text: "It will not be won", color: "#a8a49a", t: 0, big: false });
      return;
    }
    this.toAlly(npc, seconds, { brain: npc.brain, faction: c.faction });
    this.bursts.push({ pos: { ...c.pos }, radius: c.radius * 2, height: 0, color: tint, t: 0, life: 0.8, ring: true });
    this.floaters.push({ pos: { ...c.pos }, text: "Friend", color: tint, t: 0, big: false });
  }

  /** Puts a creature at the player's side: it follows and fights as a companion does. */
  private toAlly(n: Npc, seconds: number, was?: { brain: NpcBrain; faction: Character["faction"] }): void {
    const brain = new CompanionBrain(n.c, 3 + this.allies.length, {
      foes: () => this.foes(),
      focus: () => this.attackTarget,
      ranged: () => !!n.c.attack.shot,
    });
    n.brain = brain;
    this.brains.set(n.c, brain);
    n.c.faction = "player";
    n.summoned = { left: seconds, was };
  }

  /** Called and befriended creatures: their time runs out, and they fade away (called) or go
   *  back to the wild (befriended). The fallen go at once. */
  private updateAllies(dt: number): void {
    for (const n of this.allies) {
      const s = n.summoned!;
      s.left -= dt;
      if (s.left > 0 || !this.player) continue;
      if (s.was) {
        n.brain = s.was.brain;
        this.brains.set(n.c, s.was.brain);
        n.c.faction = s.was.faction;
        n.summoned = undefined;
        if (n.c.alive) this.floaters.push({ pos: { ...n.c.pos }, text: "Goes its way", color: "#c9b994", t: 0, big: false });
        continue;
      }
      if (n.c.alive) this.bursts.push({ pos: { ...n.c.pos }, radius: 0.9, height: 0.5, color: "#cfe9a8", t: 0, life: ALLY_FADE });
      this.removeNpc(n);
    }
  }

  /** Where a shot or bolt aimed at the pointer goes: at the creature under it (its picture,
   *  as clicking finds it, not only its feet), when it can be struck; else the ground there.
   *  Aiming at a foe's middle then hits it, as it looks it should. */
  private aimAt(cssX: number, cssY: number): Vec2 {
    const c = this.pick(cssX, cssY);
    if (c && this.canHit(this.player, c, true)) return { ...c.pos };
    return this.mouseToWorld(cssX, cssY);
  }

  /** How what a kit holds shoots, if it does: a bow's arrow, or a charged item's bolt. */
  private shotOf(kit: Hero): { speed: number; range: number } | null {
    const c = kit.charged;
    if (c && kit.shoots) {
      const e = SPELLS[c.spell].effect;
      if (e.kind === "bolt") return { speed: e.speed, range: e.range };
    }
    return WEAPONS[kit.weapon].shot ?? null;
  }

  /** The creature the player could strike nearest a point, within `within` metres of it (of
   *  those `fits` allows, if given). */
  private nearestTarget(at: Vec2, within: number, fits?: (c: Character) => boolean): Character | null {
    let best: Character | null = null;
    let bestD = within;
    for (const c of this.characters) {
      if (!this.canHit(this.player, c, true) || (fits && !fits(c))) continue;
      const d = Math.hypot(c.pos.x - at.x, c.pos.y - at.y) - c.radius;
      // Foes before the peaceful: a neutral creature must be nearer to be picked.
      const score = c.faction === "neutral" ? d + 0.5 : d;
      if (score < bestD) {
        best = c;
        bestD = score;
      }
    }
    return best;
  }

  /** Bolts fly like arrows: until they strike someone, something solid, or run out of range.
   *  A bursting bolt then hurts every foe near where it landed. */
  private updateBolts(dt: number): void {
    const STEP = 0.2;
    // Fire flying past scatters what fears it (bats).
    for (const b of this.bolts) {
      if (b.kind !== "fire") continue;
      for (const n of this.npcs) {
        if (n.brain instanceof Brain && n.c.def.flyer?.fearsFire && n.c.alive && Math.hypot(n.c.pos.x - b.pos.x, n.c.pos.y - b.pos.y) < 4) {
          n.brain.startle();
          if (b.from === this.player) this.people.journal.saw(n.c.def.sheet, "scatter");
        }
      }
    }
    this.bolts = this.bolts.filter((b) => {
      let travel = Math.min(b.speed * dt, b.left);
      b.left -= travel;
      while (travel > 0) {
        const step = Math.min(STEP, travel);
        travel -= step;
        b.pos = { x: b.pos.x + b.dir.x * step, y: b.pos.y + b.dir.y * step };
        if (!this.map.contains(b.pos.x, b.pos.y) || this.map.blocksArrow(b.pos.x, b.pos.y)) {
          this.boltLands(b, null);
          return false;
        }
        for (const c of this.characters) {
          if (!this.canHit(b.from, c, true) || b.struck?.has(c)) continue;
          if (Math.hypot(c.pos.x - b.pos.x, c.pos.y - b.pos.y) > c.radius + b.size + this.slack(b.from)) continue;
          this.hit(b.from, c, { damage: b.damage, knockback: b.knockback, magic: true, kind: b.kind });
          if (b.hold && c.alive && !this.shrugs(c, "root")) c.rooted = Math.max(c.rooted, b.hold);
          if (b.inflicts && c.alive && this.rng() < b.inflicts.chance) this.inflict(c, b.inflicts, b.from);
          if (b.chain) this.chainFrom(b, c);
          if (b.struck) {
            b.struck.add(c);
            this.bursts.push({ pos: { ...b.pos }, radius: b.size * 3, height: ARROW_HEIGHT, color: b.color, t: 0, life: 0.25 });
            continue;
          }
          this.boltLands(b, c);
          return false;
        }
      }
      if (b.left > 0) return true;
      this.boltLands(b, null);
      return false;
    });
  }

  /** Breaths of fire: sweep each along its aim, burn whoever is in the cone every half
   *  second, throw flames, and scorch the ground. A breath ends when its time is up or its
   *  breather is interrupted (killed, hurt out of the state, or the state ends). */
  private updateBreaths(dt: number): void {
    const HEAD = 1.6;  // how far ahead of its middle the fire starts, in body radii
    this.breaths = this.breaths.filter((b) => {
      const att = b.from;
      const def = b.attack.breath!;
      b.t += dt;
      if (!att.alive || att.hidden || att.anim.state !== b.attack.state || b.t > def.seconds) return false;
      const sweep = ((def.sweep ?? 0) * Math.PI) / 180 * Math.sin((2 * Math.PI * b.t) / def.seconds);
      const aim = Math.atan2(att.aimDir.y, att.aimDir.x) + sweep;
      b.dir = { x: Math.cos(aim), y: Math.sin(aim) };
      const origin = { x: att.pos.x + b.dir.x * att.radius * HEAD, y: att.pos.y + b.dir.y * att.radius * HEAD };
      const up = att.flying ? 3 : 1.8;
      // Flames: a gout flying out along the cone, spreading as they go.
      for (let i = 0; i < Math.ceil(90 * dt); i++) {
        const spread = (this.rng() - 0.5) * Math.atan2(def.width / 2, def.length) * 2;
        const a2 = aim + spread;
        const speed = def.length * (1.6 + this.rng() * 0.8);
        this.flames.push({ pos: { ...origin }, vel: { x: Math.cos(a2) * speed, y: Math.sin(a2) * speed }, height: up,
          t: 0, life: 0.45 + this.rng() * 0.2, size: 0.25 + this.rng() * 0.25 });
      }
      b.tick -= dt;
      if (b.tick > 0) return true;
      b.tick += 0.5;
      // Harm everyone in the cone.
      for (const c of [...this.characters]) {
        if (!this.canHit(att, c, true)) continue;
        const dx = c.pos.x - origin.x;
        const dy = c.pos.y - origin.y;
        const along = dx * b.dir.x + dy * b.dir.y;
        if (along < -c.radius || along > def.length + c.radius) continue;
        const side = Math.abs(-dx * b.dir.y + dy * b.dir.x);
        const half = 0.4 + (def.width / 2 - 0.4) * Math.max(0, along) / def.length;
        if (side > half + c.radius) continue;
        if (!this.map.lineClear(origin, c.pos, 0.05)) continue;  // behind a pillar
        this.hit(att, c, { damage: b.attack.damage, knockback: b.attack.knockback, kind: b.attack.kind, inflicts: b.attack.inflicts });
        if (c === this.player) this.people.journal.saw(att.def.sheet, "breath");
      }
      // Scorch the ground along it.
      for (let k = 0; k < 3; k++) {
        const d = def.length * (0.25 + 0.7 * this.rng());
        const off = (this.rng() - 0.5) * def.width * (d / def.length);
        const at = { x: origin.x + b.dir.x * d - b.dir.y * off, y: origin.y + b.dir.y * d + b.dir.x * off };
        if (this.map.contains(at.x, at.y) && this.map.depthAt(at.x, at.y) < 0.05) {
          this.scorches.push({ pos: at, radius: 0.5 + this.rng() * 0.5, t: 0, life: 40 });
        }
      }
      if (this.scorches.length > 160) this.scorches.splice(0, this.scorches.length - 160);
      return true;
    });
    this.flames = this.flames.filter((f) => {
      f.t += dt;
      f.pos = { x: f.pos.x + f.vel.x * dt, y: f.pos.y + f.vel.y * dt };
      f.height = Math.max(0.2, f.height - dt * 2.5);
      return f.t < f.life;
    });
    this.scorches = this.scorches.filter((sc) => (sc.t += dt) < sc.life);
  }

  /** Scorch marks on the ground, under everything standing on it. */
  private drawScorches(cam: Vec2): void {
    if (!this.scorches.length) return;
    const ctx = this.ctx;
    const s = this.scale;
    for (const sc of this.scorches) {
      const p = this.toCanvas(sc.pos.x, sc.pos.y, cam);
      const fade = Math.min(1, (sc.life - sc.t) / 8) * Math.min(1, sc.t / 0.3);
      const rx = sc.radius * HALF_W * s * 1.4;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rx);
      g.addColorStop(0, `rgba(20,14,10,${0.7 * fade})`);
      g.addColorStop(1, "rgba(20,14,10,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, rx / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Where a bolt ends: a flash, and for a bursting one, harm all round (but to `struck`,
   *  already hit). */
  /** Lightning leaps from the one a bolt struck to the nearest others, each once, at three
   *  quarters of the harm. */
  private chainFrom(b: Bolt, first: Character): void {
    const hit = new Set<Character>([first]);
    let from = first;
    const dmg: [number, number] = [Math.max(1, Math.round(b.damage[0] * 0.75)), Math.max(1, Math.round(b.damage[1] * 0.75))];
    for (let i = 0; i < b.chain!; i++) {
      let next: Character | null = null;
      let best = CHAIN_REACH;
      for (const c of this.characters) {
        if (hit.has(c) || !this.canHit(b.from, c, true)) continue;
        const d = this.dist(c, from) - c.radius;
        if (d < best) {
          best = d;
          next = c;
        }
      }
      if (!next) return;
      this.zap(from.pos, next.pos, b.color);
      this.hit(b.from, next, { damage: dmg, knockback: 0.5, magic: true, kind: b.kind });
      hit.add(next);
      from = next;
    }
  }

  private boltLands(b: Bolt, struck: Character | null): void {
    this.bursts.push({ pos: { ...b.pos }, radius: b.burst ?? b.size * 3, height: ARROW_HEIGHT, color: b.color, t: 0, life: b.burst ? 0.5 : 0.25 });
    this.burnWebs(b.pos, b.burst ?? 0.5, b.kind);
    if (!b.burst) return;
    const half: [number, number] = [Math.max(1, Math.round(b.damage[0] / 2)), Math.max(1, Math.round(b.damage[1] / 2))];
    for (const c of [...this.characters]) {
      if (c === struck || !this.canHit(b.from, c, true)) continue;
      if (Math.hypot(c.pos.x - b.pos.x, c.pos.y - b.pos.y) > b.burst + c.radius) continue;
      this.hit(b.from, c, { damage: half, knockback: b.knockback, magic: true, kind: b.kind });
    }
  }

  /** Bolts in flight (a glowing ball with a fading tail), flashes of spellcraft, the
   *  Will-o'-Wisp at the player's shoulder, and frost round the feet of the bound. Drawn after
   *  the light, so they glow in the dark. */
  private drawMagic(cam: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    const lift = (h: number) => h * PIXELS_PER_METER * SMOKE_UP * s;
    const px = HALF_W * s * 1.2;  // canvas pixels across a metre, about
    // Creatures that shine (a wisp) are drawn again over the dark of night, undimmed.
    const dark = darkness(hourOf(this.people.clock));
    const shining = this.characters.filter((c) => c.def.glow && !c.hidden && c.opacity > 0);
    if (dark > 0) {
      for (const c of shining) {
        const p = this.toCanvas(c.pos.x, c.pos.y, cam);
        ctx.globalAlpha = c.opacity * Math.min(1, dark * 1.2);
        c.anim.draw(ctx, p.x, p.y, s);
      }
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = (x: number, y: number, r: number, color: string, alpha: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${alpha})`);
      g.addColorStop(0.3, hexA(color, alpha * 0.9));
      g.addColorStop(1, hexA(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const b of this.bolts) {
      const at = this.toCanvas(b.pos.x, b.pos.y, cam);
      const r = Math.max(3, b.size * px * 2.2);
      for (let k = 4; k >= 1; k--) {
        const t = this.toCanvas(b.pos.x - b.dir.x * k * 0.22, b.pos.y - b.dir.y * k * 0.22, cam);
        glow(t.x, t.y - lift(ARROW_HEIGHT), r * (1 - k * 0.16), b.color, 0.35 * (1 - k * 0.2));
      }
      glow(at.x, at.y - lift(ARROW_HEIGHT), r, b.color, 1);
    }
    for (const b of this.bursts) {
      const k = b.t / b.life;
      const at = this.toCanvas(b.pos.x, b.pos.y, cam);
      if (b.ring) {
        const rx = b.radius * HALF_W * s * 1.45 * (0.3 + 0.7 * k);
        ctx.strokeStyle = hexA(b.color, 0.9 * (1 - k));
        ctx.lineWidth = Math.max(2, 3 * s * (1 - k));
        ctx.beginPath();
        ctx.ellipse(at.x, at.y, rx, rx / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else glow(at.x, at.y - lift(b.height), Math.max(4, b.radius * px * (0.5 + k)), b.color, 0.9 * (1 - k));
    }
    // A breath's flames, and the ember glow in a breather's throat before it comes.
    for (const f of this.flames) {
      const at = this.toCanvas(f.pos.x, f.pos.y, cam);
      const k = f.t / f.life;
      const color = k < 0.3 ? "#ffd060" : k < 0.65 ? "#ff8a20" : "#c83a10";
      glow(at.x, at.y - lift(f.height), Math.max(3, f.size * px * (0.8 + 1.6 * k)), color, 0.75 * (1 - k));
    }
    for (const c of this.characters) {
      const a = c.attack;
      if (!c.alive || c.hidden || !a.breath || !c.isAttacking) continue;
      const share = c.anim.time / Math.max(0.01, c.anim.duration());
      const at = this.toCanvas(c.pos.x + c.aimDir.x * c.radius * 1.4, c.pos.y + c.aimDir.y * c.radius * 1.4, cam);
      glow(at.x, at.y - lift(c.flying ? 3.2 : 2.2), (10 + 18 * Math.min(1, share * 3)) * Math.max(0.6, s), "#ff7a20", 0.8);
    }
    // ...with a halo about the light, flickering, faint by day.
    for (const c of shining) {
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      const flicker = 0.85 + 0.1 * Math.sin(this.time * 9 + c.pos.x) + 0.05 * Math.sin(this.time * 23 + c.pos.y);
      glow(p.x, p.y - lift(c.def.floats ?? 0.5), 16 * Math.max(0.6, s) * flicker, c.def.glow!, (0.25 + 0.6 * dark) * c.opacity);
    }
    if (this.wisp > 0 && this.player.alive) {
      const w = this.wispPos(cam);
      const fade = Math.min(1, this.wisp / 3);
      glow(w.x, w.y, 9 * Math.max(0.6, s), SPELLS.will_o_wisp.tint, 0.95 * fade);
    }
    ctx.globalCompositeOperation = "source-over";
    // Frost round the feet of anyone bound.
    for (const c of this.characters) {
      if (c.rooted <= 0 || !c.alive) continue;
      const at = this.toCanvas(c.pos.x, c.pos.y, cam);
      const rx = c.radius * HALF_W * s * 1.5;
      const webbed = this.webs.some((w) => w.holding === c);
      ctx.strokeStyle = webbed ? `rgba(232, 230, 220, ${0.6 + 0.3 * Math.min(1, c.rooted)})` : hexA(SPELLS.binding.tint, 0.5 + 0.4 * Math.min(1, c.rooted));
      ctx.lineWidth = Math.max(1.5, 2 * s);
      ctx.beginPath();
      ctx.ellipse(at.x, at.y, rx, rx / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Stars wheeling over the head of anyone stunned.
    for (const c of this.characters) {
      if (!c.stunned || !c.alive || c.hidden) continue;
      const at = this.toCanvas(c.pos.x, c.pos.y, cam);
      const top = at.y - c.def.pickBox[1] * s - 4 * s;
      const r = Math.max(6, c.radius * HALF_W * s);
      ctx.fillStyle = AILMENTS.stun.tint;
      for (let k = 0; k < 3; k++) {
        const t = this.time * 4 + (k * Math.PI * 2) / 3;
        const x = at.x + Math.cos(t) * r;
        const y = top + Math.sin(t) * r * 0.35;
        const z = Math.max(1.5, 1.6 * s);
        ctx.fillRect(Math.round(x - z), Math.round(y - z), Math.round(2 * z), Math.round(2 * z));
      }
    }
    ctx.restore();
  }

  /** Where the Will-o'-Wisp bobs, on the canvas: by the player's shoulder. */
  private wispPos(cam: Vec2): Vec2 {
    const p = this.player.pos;
    const at = this.toCanvas(p.x - 0.35, p.y - 0.35, cam);
    return { x: at.x, y: at.y - (1.9 + 0.12 * Math.sin(this.time * 2.6)) * PIXELS_PER_METER * SMOKE_UP * this.scale };
  }

  /** While a spell waits for its target: a ring at the pointer, and for a bolt its line of
   *  flight (red where it would strike someone), or a ring under whoever would be bound. */
  private drawAim(cam: Vec2): void {
    const aim = this.aiming;
    const p = this.player;
    if (!aim || !p.alive) return;
    const def: SpellDef = SPELLS[aim.spell];
    const ctx = this.ctx;
    const s = this.scale;
    const m = this.mouseToWorld(this.input.mouseX, this.input.mouseY);
    ctx.save();
    ctx.lineWidth = Math.max(1.5, 1.5 * s);
    const e = def.effect;
    let victim: Character | null = null;
    if (e.kind === "bolt") {
      const to = this.aimAt(this.input.mouseX, this.input.mouseY);
      const dir = this.unit({ x: to.x - p.pos.x, y: to.y - p.pos.y });
      const path = this.arrowPath(p, dir, e.range);
      victim = path.victim;
      const a = this.toCanvas(p.pos.x + dir.x * 0.4, p.pos.y + dir.y * 0.4, cam);
      const b = this.toCanvas(path.end.x, path.end.y, cam);
      ctx.setLineDash([4 * s, 4 * s]);
      ctx.strokeStyle = victim ? "rgba(255, 120, 90, 0.8)" : hexA(def.tint, 0.6);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const hovered = this.pick(this.input.mouseX, this.input.mouseY);
      const fits = (c: Character) => this.canHit(p, c, true) && (e.kind !== "soothe" || (!!c.def.animal && !this.npcOf(c)?.who));
      victim = hovered && fits(hovered) ? hovered : this.nearestTarget(m, 1.5, fits);
    }
    const at = this.toCanvas(m.x, m.y, cam);
    ctx.strokeStyle = hexA(def.tint, 0.85);
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, 10 * Math.max(0.7, s), 5 * Math.max(0.7, s), 0, 0, Math.PI * 2);
    ctx.stroke();
    if (victim) {
      const q = this.toCanvas(victim.pos.x, victim.pos.y, cam);
      const rx = victim.radius * HALF_W * s * 1.45;
      ctx.strokeStyle = `rgba(255, 90, 60, ${0.7 + 0.3 * Math.sin(this.time * 6)})`;
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, rx, rx / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ people's days

  /** Puts everyone whose day has them in this map now where it has them (asleep in bed at
   *  night): on arriving in a map, and after a night's sleep. Only those of one kind when
   *  given (its sheet has just loaded). */
  private placePeople(kind?: SheetKey): void {
    const here = this.map.data.id;
    for (const [id, def] of Object.entries(PEOPLE)) {
      if (!keepsDays(def) || !def.looks || (kind && def.looks.kind !== kind)) continue;
      if (this.people.all[id]?.dead || this.party.has(id) || this.npcs.some((n) => n.who?.id === id)) continue;
      const stop = stopNow(def, this.people.clock)!;
      const { map, spot } = placeOf(stop);
      if (map !== here) continue;
      const at = this.spotPoint(spot);
      if (at) this.spawnPerson(id, stop, at, null);
    }
  }

  /** Someone with a day, at a point: walking on to `walkTo`, or settled where they are (in
   *  bed, if their stop is sleep). */
  private spawnPerson(id: string, stop: Stop, at: Vec2, walkTo: Vec2 | null): void {
    const def = PEOPLE[id];
    const key = def.looks!.kind as SheetKey;
    if (!this.sheets[key]) {
      // Not loaded yet: it loads, and the next look at the day brings them.
      void this.sheet(key).catch(() => {});
      return;
    }
    const names = variantNames(this.sheets[key]!);
    const want = def.looks!.variant ?? "base";
    const npc = this.makeNpc(key, walkTo ?? at, names.includes(want) ? want : "base", { id, def });
    npc.c.pos = { ...at };
    npc.day = { stop, out: false };
    const brain = npc.brain as AnimalBrain;
    brain.keep = { wander: stop.wander, acts: stop.acts };
    this.npcs.push(npc);
    if (walkTo) brain.goTo(walkTo);
    else if (stop.sleep) this.lieDown(npc, placeOf(stop).spot);
    else if (stop.sit) this.sitDown(npc, placeOf(stop).spot);
  }

  /**
   * Looks at the clock for everyone with a day. Someone whose stop has changed sets off for
   * the new one: a spot here, or the way out toward the map it is in. Someone whose day now
   * brings them here comes in by the way from where they were. Those who reach their bed lie
   * down; those who reach the way out are gone.
   */
  private keepDays(): void {
    if (!this.map || !this.player) return;
    const here = this.map.data.id;
    const places = this.world.places ?? {};
    for (const [id, def] of Object.entries(PEOPLE)) {
      if (!keepsDays(def) || !def.looks || this.people.all[id]?.dead || this.party.has(id)) continue;
      const stop = stopNow(def, this.people.clock)!;
      const { map, spot } = placeOf(stop);
      const npc = this.npcs.find((n) => n.who?.id === id);
      if (!npc) {
        if (map !== here || !this.dayPlaced) continue;
        const at = this.spotPoint(spot);
        if (!at) continue;
        const prev = placeOf(stopAndPrior(def, this.people.clock)?.prior ?? stop).map;
        const entry = prev !== here ? wayOut(places, here, prev) : null;
        const from = entry ? this.map.nearestClear({ x: entry[0], y: entry[1] }, 0.4) : null;
        this.spawnPerson(id, stop, from ?? at, from ? at : null);
        continue;
      }
      if (!npc.day || !(npc.brain instanceof AnimalBrain) || !npc.c.alive) continue;
      const brain = npc.brain;
      // Woken, or brought to their feet, by a blow.
      if (npc.bed && npc.c.hp < npc.c.maxHp) this.wakeUp(npc);
      if (npc.seat && npc.c.hp < npc.c.maxHp) this.standUp(npc);
      if (npc.day.stop !== stop) {
        npc.day.stop = stop;
        if (npc.bed) this.wakeUp(npc);
        if (npc.seat) this.standUp(npc);
        brain.keep = { wander: stop.wander, acts: stop.acts };
        if (map === here) {
          const at = this.spotPoint(spot);
          npc.day.out = false;
          if (at) {
            npc.home = at;
            brain.home = at;
            brain.goTo(at);
          }
        } else {
          const out = wayOut(places, here, map);
          npc.day.out = true;
          brain.goTo(out ? this.map.nearestClear({ x: out[0], y: out[1] }, 0.4) : this.awayFromPlayer(npc.c));
        }
        continue;
      }
      // Held up too long, or lost: out of sight, they are simply there (or gone).
      if (brain.goal && (brain.travelled > DAY_WALK_LIMIT || brain.lost > 4) && !this.onScreen(npc.c.pos)) {
        if (npc.day.out) this.removeNpc(npc);
        else {
          npc.c.pos = { ...brain.goal };
          brain.goal = null;
          brain.arrived = true;
        }
      }
      if (brain.arrived) {
        brain.arrived = false;
        if (npc.day.out) this.removeNpc(npc);
        else if (stop.sleep) this.lieDown(npc, spot);
        else if (stop.sit) this.sitDown(npc, spot);
      }
    }
  }

  /** Everyone with a day put straight where it has them now (after the clock jumps). */
  private resetDays(): void {
    for (const n of this.npcs.filter((n) => n.day && !this.party.has(n.who!.id))) this.removeNpc(n);
    this.placePeople();
  }

  /** A spot in this map, as somewhere to stand: beside it, if it is a bed. */
  private spotPoint(spot: string): Vec2 | null {
    const sp = this.map.data.spots?.[spot];
    return sp ? this.map.nearestClear({ x: sp[0], y: sp[1] }, 0.35) : null;
  }

  /** Someone gone from this map (walked out). */
  private removeNpc(npc: Npc): void {
    if (this.talking?.npc === npc) this.endTalk();
    if (this.talkTarget === npc) this.talkTarget = null;
    this.npcs = this.npcs.filter((n) => n !== npc);
    this.brains.delete(npc.c);
    this.barks = this.barks.filter((b) => b.c !== npc.c);
  }

  /** Into bed: lying on their back along it, head on the pillow, still until woken. */
  private lieDown(npc: Npc, spot: string): void {
    const bed = this.props.find((p) => p.id === spot && isBed(p));
    if (!bed || !(npc.brain instanceof AnimalBrain)) return;
    npc.bed = bed;
    npc.brain.asleep = true;
    npc.brain.goal = null;
    const c = npc.c;
    c.moveDir = { x: 0, y: 0 };
    // The pose is the death clip's last frame: flat on the back, the head away from the
    // facing. A bed's pillow is at its own -x end, so face its +x end, and lie a little
    // toward the pillow (the fallen body is centred, and its head falls short of the pillow
    // in some facings, under the blanket's edge).
    const along = yawOffset(1, 0, bed.variant.yaw);
    c.pos = { x: bed.pos.x - along.x * SLEEPER_UP, y: bed.pos.y - along.y * SLEEPER_UP };
    c.anim.facing = facingFor(along.x, along.y, c.anim.facing);
    if (c.anim.hasState("death")) {
      c.anim.set("death");
      c.anim.frame = c.anim.anim.frames.length - 1;
      c.anim.finished = true;
    }
  }

  /** Up out of bed, standing beside it. */
  private wakeUp(npc: Npc): void {
    const bed = npc.bed;
    if (!bed) return;
    npc.bed = undefined;
    if (npc.brain instanceof AnimalBrain) npc.brain.asleep = false;
    npc.c.anim.set("idle");
    npc.c.pos = this.map.nearestClear(bed.pos, npc.c.radius);
  }

  /** Down on a seat: exactly on the spot, facing the spot's way (or the nearest table), in
   *  the sit state; the stool or bench under them is remembered for drawing order. */
  private sitDown(npc: Npc, spot: string): void {
    const sp = this.map.data.spots?.[spot];
    const c = npc.c;
    if (!sp || !(npc.brain instanceof AnimalBrain) || !c.anim.hasState("sit")) return;
    const at = { x: sp[0], y: sp[1] };
    c.moveDir = { x: 0, y: 0 };
    c.pos = at;
    const near = (names: string[], r: number) => {
      let best: Prop | null = null;
      let bestD = r;
      for (const p of this.props) {
        if (!names.includes(p.asset.meta.name)) continue;
        const d = Math.hypot(p.pos.x - at.x, p.pos.y - at.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      return best;
    };
    const face = this.map.data.faces?.[spot] as Facing | undefined;
    const table = face ? null : near(["Table"], 2.5);
    if (face) c.anim.facing = face;
    else if (table) c.anim.facing = facingFor(table.pos.x - at.x, table.pos.y - at.y, c.anim.facing);
    c.anim.set("sit");
    npc.brain.seated = true;
    npc.brain.goal = null;
    npc.seat = { prop: near(["Stool", "Bench"], 1.0) };
  }

  /** Up off the seat, standing clear of it. */
  private standUp(npc: Npc): void {
    if (!npc.seat) return;
    npc.seat = undefined;
    if (npc.brain instanceof AnimalBrain) npc.brain.seated = false;
    npc.c.anim.set("idle");
    npc.c.pos = this.map.nearestClear(npc.c.pos, npc.c.radius);
  }

  /** Seated (drawn on the seat, and not pushed about). */
  private seated(c: Character): boolean {
    const b = this.brains.get(c);
    return b instanceof AnimalBrain && b.seated;
  }

  /**
   * A blanket over a bed, as a sprite made once at game scale: a box of wool from the foot
   * of the bed to just short of the pillow, rising a little over the body and hanging down
   * the bed's sides, with the linen sheet turned down at the top and a dark outline like the
   * sprites'. Drawn over the sleeper, so only their head shows.
   */
  private blanket(bed: Prop): { canvas: HTMLCanvasElement; ox: number; oy: number } {
    let made = this.blankets.get(bed);
    if (made) return made;
    const [len, wid] = bed.asset.meta.collision_box ?? [2, 1];
    const u = yawOffset(1, 0, bed.variant.yaw);  // along the bed, head at -u
    const v = yawOffset(0, 1, bed.variant.yaw);
    const k = PIXELS_PER_METER * SMOKE_UP;
    const top = BED_TOP + BLANKET_RISE;
    const low = BED_TOP - BLANKET_HANG;
    const at = (a: number, b: number, h: number): [number, number] => {
      const s = worldToScreen(a * u.x + b * v.x, a * u.y + b * v.y);
      return [s.x, s.y - h * k];
    };
    const u0 = -len / 2 + BLANKET_HEAD;
    const u1 = len / 2 + 0.03;
    const v0 = -wid / 2 - 0.05;
    const v1 = wid / 2 + 0.05;
    const pts = [u0, u1].flatMap((a) => [v0, v1].flatMap((b) => [at(a, b, top), at(a, b, low)]));
    const minX = Math.floor(Math.min(...pts.map((p) => p[0]))) - 2;
    const minY = Math.floor(Math.min(...pts.map((p) => p[1]))) - 2;
    const w = Math.ceil(Math.max(...pts.map((p) => p[0]))) - minX + 3;
    const h = Math.ceil(Math.max(...pts.map((p) => p[1]))) - minY + 3;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const seed = [...(bed.id ?? `${bed.pos.x},${bed.pos.y}`)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const wool = BLANKET_WOOLS[seed % BLANKET_WOOLS.length];
    const tone = (c: [number, number, number], f: number) => `rgb(${c.map((x) => Math.min(255, Math.round(x * f))).join(",")})`;
    const quad = (q: [number, number][], fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (const [x, y] of q) ctx.lineTo(x - minX, y - minY);
      ctx.closePath();
      ctx.fill();
    };
    // The sides that face the camera (outward toward +x or +y), then the top.
    const sides: [number, number, number, number, Vec2][] = [
      [u0, v0, u1, v0, { x: -v.x, y: -v.y }], [u1, v0, u1, v1, u], [u1, v1, u0, v1, v], [u0, v1, u0, v0, { x: -u.x, y: -u.y }],
    ];
    for (const [a0, b0, a1, b1, out] of sides) {
      if (out.x + out.y <= 0) continue;
      const head = a0 === u0 && a1 === u0;
      quad([at(a0, b0, top), at(a1, b1, top), at(a1, b1, low), at(a0, b0, low)], head ? tone(LINEN, 0.8) : tone(wool, 0.68));
    }
    quad([at(u0, v0, top), at(u1, v0, top), at(u1, v1, top), at(u0, v1, top)], tone(wool, 1));
    // The body's ridge down the middle, and the sheet turned down over the top edge.
    quad([at(u0 + 0.14, -0.14, top), at(u1 - 0.25, -0.14, top), at(u1 - 0.25, 0.14, top), at(u0 + 0.14, 0.14, top)], tone(wool, 1.16));
    quad([at(u0, v0, top), at(u0 + 0.13, v0, top), at(u0 + 0.13, v1, top), at(u0, v1, top)], tone(LINEN, 1));
    // Hard pixel edges, and a dark outline round the whole.
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 128 ? 255 : 0;
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] === 255;
    const edge: number[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push((y * w + x) * 4);
      }
    }
    for (const i of edge) d.set([38, 26, 22, 255], i);
    ctx.putImageData(img, 0, 0);
    made = { canvas, ox: -minX, oy: -minY };
    this.blankets.set(bed, made);
    return made;
  }

  /** The part of a bed a sleeper's head may show in, on the canvas: the outline of a box over
   *  the pillow end, from the head of the bed to where the blanket starts, a pillow's width,
   *  from just below the mattress to a head's height above it. */
  private pillowArea(bed: Prop, cam: Vec2): [number, number][] {
    const [len] = bed.asset.meta.collision_box ?? [2, 1];
    const u = yawOffset(1, 0, bed.variant.yaw);
    const v = yawOffset(0, 1, bed.variant.yaw);
    const s = this.scale;
    const k = PIXELS_PER_METER * SMOKE_UP * s;
    const pts: [number, number][] = [];
    for (const a of [-len / 2 - 0.1, -len / 2 + BLANKET_HEAD + 0.02]) {
      for (const b of [-PILLOW_HALF, PILLOW_HALF]) {
        for (const h of [BED_TOP - 0.1, BED_TOP + 0.3]) {
          const at = this.toCanvas(bed.pos.x + a * u.x + b * v.x, bed.pos.y + a * u.y + b * v.y, cam);
          pts.push([at.x, at.y - h * k]);
        }
      }
    }
    return convexHull(pts);
  }

  /** Asleep in a bed (drawn lying on it, and left alone by everything else). */
  private asleep(c: Character): boolean {
    const b = this.brains.get(c);
    return b instanceof AnimalBrain && b.asleep;
  }

  /** Someone asleep, spoken to: a mumble, and back to sleep. */
  private mumble(npc: Npc): void {
    const lines = npc.who?.def.asleep ?? MUMBLES;
    const text = lines[Math.floor(this.rng() * lines.length)];
    this.barks = this.barks.filter((b) => b.c !== npc.c);
    this.barks.push({ c: npc.c, text, t: 0 });
  }

  /** Whether a point is on the canvas (with a margin). */
  private onScreen(p: Vec2): boolean {
    const at = this.toCanvas(p.x, p.y, this.camScreen());
    const m = 120 * this.scale;
    return at.x > -m && at.y > -m && at.x < this.canvas.width + m && at.y < this.canvas.height + m;
  }

  // ------------------------------------------------------------ time of day

  /** Lies down in a bed, if it is late enough and no foe is near: the screen goes dark,
   *  the night passes (wake), and the player gets up at dawn. */
  private goToBed(bed?: Prop): void {
    const p = this.player;
    if (!p.alive || p.mount) return;
    const owner = bed?.id ? bedOwner(`${this.map.data.id}/${bed.id}`) : null;
    if (owner) {
      this.note({ text: `That is ${PEOPLE[owner].name}'s bed` });
      return;
    }
    // A bed let by the night (the spare at the Arms) is the player's only on a night paid for.
    const key = bed?.id ? `${this.map.data.id}/${bed.id}` : "";
    const letter = key ? Object.values(PEOPLE).find((def) => def.lets === key) : undefined;
    if (letter && !this.people.lodged(key)) {
      this.note({ text: `That bed is let by ${letter.name}: pay for a night first` });
      return;
    }
    if (!bedtime(hourOf(this.people.clock))) {
      this.note({ text: "It is too early to sleep" });
      return;
    }
    if (this.foes().some((f) => this.dist(f, p) < SLEEP_FOE)) {
      this.note({ text: "You can't sleep with foes about", color: "#ff7a64" });
      return;
    }
    this.stopWork();
    this.endTalk();
    this.shutChest();
    this.playerPath = null;
    this.attackTarget = null;
    this.talkTarget = null;
    this.sleep = { t: 0, woke: false };
  }

  /** The night passes: the clock goes to morning, and the player and party are rested. */
  private wake(): void {
    this.people.clock = wakeClock(this.people.clock);
    // Horses left on other maps find their way home in the night.
    const near = [this.map.data.id, this.kept?.map.data.id];
    for (const [id, h] of Object.entries(this.people.horses)) {
      if (!near.includes(h.map) && this.ridden?.horse !== id) delete this.people.horses[id];
    }
    this.resetDays();
    this.player.hp = this.player.maxHp;
    this.hero.meals = [];
    this.hero.me = this.hero.maxMe;
    for (const n of this.members) if (n.c.alive) n.c.hp = n.c.maxHp;
    this.people.save();
  }

  /** Multiplies the world by the light of the hour, with pools of light round hearths, lit
   *  doorways, and a little round the player so the way stays visible. */
  private drawLight(cam: Vec2): void {
    const hour = hourOf(this.people.clock);
    const interior = !!this.map.data.interior;
    const sky = ambient(hour, interior);
    if (sky.every((v) => v >= 255)) return;
    const dark = darkness(hour);
    const s = this.scale;
    const m = HALF_W * s * 1.2;  // canvas pixels across a metre of ground, about
    const up = PIXELS_PER_METER * SMOKE_UP * s;
    const lights: Light[] = [];
    for (const prop of this.props) {
      if (prop.asset.meta.name !== "Hearth") continue;
      const at = this.toCanvas(prop.pos.x, prop.pos.y, cam);
      const seed = prop.pos.x * 3.1 + prop.pos.y * 1.7;
      const flicker = 0.88 + 0.08 * Math.sin(this.time * 7.3 + seed) + 0.04 * Math.sin(this.time * 19.1 + seed * 2);
      lights.push({ x: at.x, y: at.y - 0.5 * up, radius: 6.5 * m * flicker, rgb: [255, 170, 90], strength: 0.95 * flicker });
    }
    for (const d of this.litDoors) {
      const at = this.toCanvas(d.x, d.y, cam);
      lights.push({ x: at.x, y: at.y - 0.6 * up, radius: 3.2 * m, rgb: [255, 180, 100], strength: 0.75 * dark });
    }
    const p = this.player.pos;
    const at = this.toCanvas(p.x, p.y, cam);
    lights.push({ x: at.x, y: at.y - 0.5 * up, radius: 5 * m, rgb: [150, 150, 170], strength: 0.35 * dark });
    // Spells give light: a bolt in flight, and the Will-o'-Wisp (fading in its last seconds).
    for (const b of this.bolts) {
      const q = this.toCanvas(b.pos.x, b.pos.y, cam);
      lights.push({ x: q.x, y: q.y - (ARROW_HEIGHT / SMOKE_UP) * 0.5 * up, radius: (b.burst ? 4 : 2.5) * m, rgb: hexRgb(b.color), strength: 0.8 });
    }
    // Creatures that shine (a wisp): a pool of their light about them.
    for (const c of this.characters) {
      if (!c.def.glow || !c.alive || c.hidden) continue;
      const q = this.toCanvas(c.pos.x, c.pos.y, cam);
      lights.push({ x: q.x, y: q.y - (c.def.floats ?? 0.5) * up * 0.9, radius: 4.5 * m, rgb: hexRgb(c.def.glow), strength: 0.85 * c.opacity });
    }
    if (this.wisp > 0 && this.player.alive) {
      const w = this.wispPos(cam);
      lights.push({ x: w.x, y: w.y, radius: this.wispRadius * m, rgb: [210, 235, 190], strength: 0.95 * Math.min(1, this.wisp / 3) });
    }
    // Gear (or a spell) that sheds light (gear.ts, light).
    const glow = this.hero.charm.light;
    if (glow && this.player.alive) lights.push({ x: at.x, y: at.y - 0.8 * up, radius: glow * m, rgb: [255, 220, 160], strength: 0.85 });
    this.lighting.draw(this.ctx, sky, lights);
  }

  /** Going to sleep: the screen darkens, says the day, and lightens again. */
  private drawSleep(): void {
    const sl = this.sleep;
    if (!sl) return;
    const k = sl.t < SLEEP_OUT ? sl.t / SLEEP_OUT
      : sl.t < SLEEP_OUT + SLEEP_HOLD ? 1
      : Math.max(0, 1 - (sl.t - SLEEP_OUT - SLEEP_HOLD) / SLEEP_IN);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `rgba(0, 0, 0, ${k})`;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (k < 0.6) return;
    const d = this.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.globalAlpha = (k - 0.6) / 0.4;
    ctx.textAlign = "center";
    ctx.font = "16px monospace";
    ctx.fillStyle = "#cdb98e";
    const text = sl.woke ? clockText(this.people.clock) : "You lie down to sleep…";
    ctx.fillText(text, this.canvas.width / d / 2, this.canvas.height / d / 2);
    ctx.globalAlpha = 1;
  }

  private drawFade(): void {
    this.drawSleep();
    const t = this.transition;
    if (!t) return;
    const k = t.phase === "out" ? Math.min(1, t.t / FADE) : t.phase === "loading" ? 1 : 1 - Math.min(1, t.t / FADE);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `rgba(0, 0, 0, ${k})`;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Where the overworld image is drawn on a canvas (the book's map): its top-left corner and
   *  scale, in the canvas's pixels. */
  private overworldLayout(c: HTMLCanvasElement): { x0: number; y0: number; fit: number } | null {
    const img = this.overworld;
    if (!img) return null;
    const v = this.mapView;
    const fit = Math.min((c.width * 0.97) / img.width, (c.height * 0.97) / img.height) * v.zoom;
    // The middle kept where the island still fills the view (or centred, where it doesn't).
    const keep = (at: number, size: number, view: number) => {
      const half = view / 2 / fit;
      return size <= 2 * half ? size / 2 : Math.max(half, Math.min(size - half, at));
    };
    if (!v.cx && !v.cy) {
      v.cx = img.width / 2;
      v.cy = img.height / 2;
    }
    v.cx = keep(v.cx, img.width, c.width);
    v.cy = keep(v.cy, img.height, c.height);
    return { x0: c.width / 2 - v.cx * fit, y0: c.height / 2 - v.cy * fit, fit };
  }

  /** Zooms the book's map by a factor, keeping the island point under the pointer (CSS
   *  pixels on its canvas; null: the middle) where it is. */
  private mapZoom(by: number, at: { x: number; y: number } | null): void {
    const c = this.book.mapCanvas;
    const before = this.overworldLayout(c);
    if (!before) return;
    const v = this.mapView;
    const zoom = Math.max(1, Math.min(MAP_ZOOM_MAX, v.zoom * by));
    if (zoom === v.zoom) return;
    const px = at ? at.x * this.dpr : c.width / 2;
    const py = at ? at.y * this.dpr : c.height / 2;
    // The island point under the pointer, before and after.
    const ix = (px - before.x0) / before.fit;
    const iy = (py - before.y0) / before.fit;
    const fit = (before.fit * zoom) / v.zoom;
    v.zoom = zoom;
    v.cx = ix - (px - c.width / 2) / fit;
    v.cy = iy - (py - c.height / 2) / fit;
  }

  /** The book's map dragged by so many CSS pixels. */
  private mapPan(dx: number, dy: number): void {
    const lay = this.overworldLayout(this.book.mapCanvas);
    if (!lay) return;
    this.mapView.cx -= (dx * this.dpr) / lay.fit;
    this.mapView.cy -= (dy * this.dpr) / lay.fit;
  }

  /** The book's map zoomed to `zoom`, looking at a world point (metres). */
  private mapLookAt(at: [number, number], zoom: number): void {
    const ow = this.world.overworld;
    const s = worldToScreen(at[0], at[1]);
    this.mapView = { zoom: Math.min(MAP_ZOOM_MAX, zoom), cx: s.x / ow.step + ow.originX, cy: s.y / ow.step + ow.originY };
  }

  /** The names on the book's map, most wanted first, and from what zoom each shows: the towns,
   *  the island's features and waters (world.toml [[label]]), then each stretch of country
   *  (an outdoor map), then the houses, shops and halls at their doors. */
  private mapNames(): MapName[] {
    if (this.mapNameList) return this.mapNameList;
    const ow = this.world.overworld;
    const out: MapName[] = [];
    for (const l of ow.labels ?? []) {
      out.push({ name: l.name, at: l.at, kind: l.kind, angle: l.angle, from: l.kind === "town" ? 1 : l.kind === "water" ? 1.4 : 1.2 });
    }
    const named = new Set(out.map((n) => n.name.toLowerCase()));
    for (const m of Object.values(this.world.maps)) {
      // Not the parts of a stretch ("Rushmere Fen, west"): its own name says enough.
      if (named.has(m.name.toLowerCase()) || m.name.includes(",")) continue;
      named.add(m.name.toLowerCase());
      out.push({ name: m.name, at: [m.origin[0] + m.size / 2, m.origin[1] + m.size / 2], kind: "country", from: 2.2 });
    }
    const places = this.world.places ?? {};
    for (const [id, m] of Object.entries(this.world.maps)) {
      for (const link of places[id]?.links ?? []) {
        const room = places[link.to];
        if (!room?.interior) continue;
        out.push({ name: room.name, at: [m.origin[0] + link.at[0], m.origin[1] + link.at[1]], kind: "house", from: 4 });
      }
    }
    return (this.mapNameList = out);
  }

  /** The outdoor map and point (its own metres) under a cursor on the overworld, or null. */
  private overworldPick(c: HTMLCanvasElement, cssX: number, cssY: number): { map: string; name: string; at: Vec2; world: Vec2 } | null {
    const lay = this.overworldLayout(c);
    if (!lay) return null;
    const ow = this.world.overworld;
    const sx = ((cssX * this.dpr - lay.x0) / lay.fit - ow.originX) * ow.step;
    const sy = ((cssY * this.dpr - lay.y0) / lay.fit - ow.originY) * ow.step;
    const w = screenToWorld(sx, sy);
    for (const [id, m] of Object.entries(this.world.maps)) {
      const x = w.x - m.origin[0];
      const y = w.y - m.origin[1];
      if (x >= 0 && y >= 0 && x <= m.size && y <= m.size) return { map: id, name: m.name, at: { x, y }, world: w };
    }
    return null;
  }

  /** The book's map: the island, where the player is (indoors, at the way out), where quests
   *  lead, a place asked for (mapFocus), and where a click would take the player. */
  private drawMap(): void {
    const c = this.book.mapCanvas;
    const w = Math.max(1, Math.round(c.clientWidth * this.dpr));
    const h = Math.max(1, Math.round(c.clientHeight * this.dpr));
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d")!;
    const img = this.overworld;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const lay = this.overworldLayout(c);
    if (!img || !lay) return;
    const mouse = this.book.mapMouse;
    const ow = this.world.overworld;
    const { x0, y0, fit } = lay;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, x0, y0, img.width * fit, img.height * fit);
    ctx.imageSmoothingEnabled = false;
    const toCanvas = (wx: number, wy: number) => {
      const s = worldToScreen(wx, wy);
      return { x: x0 + (s.x / ow.step + ow.originX) * fit, y: y0 + (s.y / ow.step + ow.originY) * fit };
    };
    // Where a click would take you.
    const hover = mouse ? this.overworldPick(c, mouse.x, mouse.y) : null;
    if (hover) {
      const s = worldToScreen(hover.world.x, hover.world.y);
      const hx = x0 + (s.x / ow.step + ow.originX) * fit;
      const hy = y0 + (s.y / ow.step + ow.originY) * fit;
      ctx.strokeStyle = "#f3ead0";
      ctx.lineWidth = 2 * this.dpr;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 8 * this.dpr, 4 * this.dpr, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    this.drawQuestMarks(ctx, lay, mouse ? mouse.x * this.dpr : -1e9, mouse ? mouse.y * this.dpr : -1e9);
    // A place asked for (a quest's, from its link): a ring that draws the eye, and its name.
    const focus = this.mapFocus;
    if (focus) {
      const { x: fx, y: fy } = toCanvas(focus.at[0], focus.at[1]);
      const d = this.dpr;
      const r = (14 + Math.sin(this.time * 4) * 3) * d;
      ctx.strokeStyle = "#9fe0ff";
      ctx.lineWidth = 2.5 * d;
      ctx.beginPath();
      ctx.ellipse(fx, fy, r, r / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1 * d;
      ctx.beginPath();
      ctx.ellipse(fx, fy, r * 1.8, r * 0.9, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (focus.caption) {
        ctx.font = `bold ${13 * d}px serif`;
        ctx.textAlign = "center";
        this.outlinedText(focus.caption, fx, fy - r - 6 * d, "#cfefff", ctx);
      }
    }
    // The names: the more zoomed in, the more of them (mapNames), most wanted first, and none
    // drawn over another. A river's name runs along it, just above the water.
    ctx.textAlign = "center";
    const d = this.dpr;
    const taken: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const STYLE: Record<MapName["kind"], [font: string, color: string]> = {
      town: [`bold ${15 * d}px serif`, "#f3ead0"], feature: [`italic ${13 * d}px serif`, "#cfd8c0"],
      water: [`italic ${12 * d}px serif`, "#a8cdea"], country: [`italic ${11 * d}px serif`, "#e0d4b0"],
      house: [`${10 * d}px serif`, "#f0e2b8"],
    };
    for (const l of this.mapNames()) {
      if (this.mapView.zoom < l.from) continue;
      const { x, y } = toCanvas(l.at[0], l.at[1]);
      const [font, color] = STYLE[l.kind];
      ctx.font = font;
      const half = ctx.measureText(l.name).width / 2 + 3 * d;
      const box = l.angle
        ? { x0: x - half * 0.8, y0: y - half * 0.6, x1: x + half * 0.8, y1: y + half * 0.6 }
        : { x0: x - half, y0: y - 12 * d, x1: x + half, y1: y + 4 * d };
      if (box.x1 < 0 || box.y1 < 0 || box.x0 > c.width || box.y0 > c.height) continue;
      if (taken.some((t) => t.x0 < box.x1 && box.x0 < t.x1 && t.y0 < box.y1 && box.y0 < t.y1)) continue;
      taken.push(box);
      if (l.kind === "house") {
        ctx.fillStyle = "#1a1208";
        ctx.fillRect(x - 2 * d, y - 2 * d, 4 * d, 4 * d);
        ctx.fillStyle = "#e8c860";
        ctx.fillRect(x - 1.2 * d, y - 1.2 * d, 2.4 * d, 2.4 * d);
        this.outlinedText(l.name, x, y - 5 * d, color, ctx);
      } else if (l.kind === "water") {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((l.angle ?? 0) * Math.PI) / 180);
        this.outlinedText(l.name, 0, l.angle ? -4 * d : 0, color, ctx);
        ctx.restore();
      } else this.outlinedText(l.name, x, y, color, ctx);
    }
    // The player, at their world position (indoors, at the way they came in): drawn over the
    // names, so a town's name never hides them, with a dark ring to stand out from the land.
    const here = this.world.maps[this.map.data.id];
    const at = here && !this.map.data.interior ? { x: this.player.pos.x + here.origin[0], y: this.player.pos.y + here.origin[1] } : this.outside;
    if (at) {
      const { x: px, y: py } = toCanvas(at.x, at.y);
      const d = this.dpr;
      const pulse = (5 + Math.sin(this.time * 5) * 1.5) * d;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.beginPath();
      ctx.arc(px, py, pulse + 3 * d, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd75e";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 1.5 * d;
      ctx.beginPath();
      ctx.arc(px, py, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Where a click would go, named.
    if (hover && mouse) {
      ctx.font = `bold ${12 * this.dpr}px monospace`;
      ctx.textAlign = "left";
      this.outlinedText(`Travel to ${hover.name}`, mouse.x * this.dpr + 14 * this.dpr, mouse.y * this.dpr + 4 * this.dpr, "#ffe7a0", ctx);
    }
  }

  /** Where the quests under way want the player next (questmarks.ts): a gold mark at each,
   *  with what is wanted there and the quest's name when the pointer is near. */
  private drawQuestMarks(ctx: CanvasRenderingContext2D, lay: { x0: number; y0: number; fit: number }, mx: number, my: number): void {
    const ow = this.world.overworld;
    const origins = Object.fromEntries(Object.entries(this.world.maps).map(([id, m]) => [id, m.origin])) as Record<string, [number, number]>;
    const marks = questMarks(this.people, this.hero, this.world.places ?? {}, origins, (id) => this.party.has(id));
    const d = this.dpr;
    const bob = Math.sin(this.time * 3) * 2 * d;
    let near: { x: number; y: number; text: string[] } | null = null;
    const seen = new Map<string, string[]>();
    for (const m of marks) {
      const s = worldToScreen(m.x, m.y);
      const x = lay.x0 + (s.x / ow.step + ow.originX) * lay.fit;
      const y = lay.y0 + (s.y / ow.step + ow.originY) * lay.fit;
      const key = `${Math.round(x / (6 * d))},${Math.round(y / (6 * d))}`;
      const lines = seen.get(key);
      const line = `${m.title}: ${m.what}`;
      if (lines) {
        if (!lines.includes(line)) lines.push(line);
        continue;
      }
      seen.set(key, [line]);
      // A gold flag on a short staff, its foot at the spot.
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(x, y, 5 * d, 2.5 * d, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1a1208";
      ctx.lineWidth = 2 * d;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 26 * d + bob);
      ctx.stroke();
      ctx.fillStyle = "#ffcf4a";
      ctx.beginPath();
      ctx.moveTo(x, y - 26 * d + bob);
      ctx.lineTo(x + 16 * d, y - 20 * d + bob);
      ctx.lineTo(x, y - 14 * d + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (Math.hypot(mx - x, my - y + 14 * d) < 18 * d) near = { x, y, text: seen.get(key)! };
    }
    if (near) {
      ctx.font = `bold ${12 * d}px monospace`;
      ctx.textAlign = "center";
      near.text.forEach((t, i) => this.outlinedText(t, near!.x, near!.y - 32 * d - (near!.text.length - 1 - i) * 15 * d, "#ffe7a0", ctx));
    }
  }

  private outlinedText(text: string, x: number, y: number, color: string, ctx = this.ctx): void {
    ctx.lineWidth = 3 * this.dpr;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // ------------------------------------------------------------ the book

  /** Opens the book at a tab, or turns it there. Opening it pauses the game: a conversation, a
   *  trade window or work under way ends first. */
  private openBook(tab: BookTab): void {
    if (this.menu.open || this.transition || this.sleep) return;
    if (!this.book.open) {
      if (this.talking) this.endTalk();
      if (this.shopWindow.open || this.bankWindow.open) this.closeShop();
      if (this.giftWindow.open) this.closeGifts();
      if (this.work) this.stopWork();
      this.aiming = null;
      this.playerPath = null;
      this.attackTarget = null;
      this.watch();
      this.almanac.reset();
    }
    const turned = !this.book.open || this.book.tab !== tab;
    this.mapFocus = null;
    this.book.show(tab);
    if (tab === "bag" || tab === "party") this.panel.show(tab);
    else if (tab === "almanac" || tab === "quests") this.almanac.section(tab);
    else if (tab === "cooking" && turned) this.cooking.enter();
  }

  /** Shuts the book: an open chest shuts with it, and a companion's kit. */
  private closeBook(): void {
    if (!this.book.open) return;
    this.book.hide();
    this.panel.hideTip();
    this.shutChest();
    this.trading = null;
    this.mapFocus = null;
    // A button still held from before must not turn into a move order once play resumes.
    this.mouseHeld = this.input.mouseDown[0];
  }

  /** Keeps the book's page drawn, and its tabs and the corner icons marked with their news. */
  private updateBook(dt: number): void {
    const people = this.people;
    const party = this.party;
    const log = JSON.stringify([people.quests, Object.keys(people.quests).map((id) => people.progress(id, this.hero))]);
    this.book.mark(
      { quests: Object.keys(people.quests).length ? log : "", almanac: String(Almanac.count(people.journal)) },
      { party: party.members.some((m) => m.requests.length > 0 || (m.owed > 0 && m.unpaid > 0)) },
    );
    this.book.update(this.canvas, !this.menu.open);
    if (!this.book.open) return;
    const tab = this.book.tab;
    if (tab === "bag" || tab === "party") this.panel.update(dt);
    else if (tab === "almanac" || tab === "quests") this.almanac.update(dt);
    else if (tab === "cooking") this.cooking.update();
    else this.drawMap();
  }

  /** A click on the book's map: travel to the place under it. */
  private mapClick(cssX: number, cssY: number): void {
    if (this.transition || !this.player?.alive) return;
    const to = this.overworldPick(this.book.mapCanvas, cssX, cssY);
    if (!to) return;
    this.closeBook();
    this.mouseHeld = false;
    this.changeMap(to.map, to.at);
  }

  /** Where a point is, for the journal. */
  private placeOf(pos: Vec2): Place {
    const interior = !!this.map.data.interior;
    return {
      map: this.map.data.id, mapName: this.mapName, area: interior ? "" : areaOf(pos.x, pos.y, this.map.size),
      at: [Math.round(pos.x), Math.round(pos.y)],
    };
  }

  private placeText(pos: Vec2): string {
    const p = this.placeOf(pos);
    return p.area ? `${p.area} of ${p.mapName}` : p.mapName;
  }

  /** Writes down who and what is on screen (named at first sight), and what is carried. */
  private watch(): void {
    if (!this.map || !this.player) return;
    const j = this.people.journal;
    const cam = this.camScreen();
    const { width: w, height: h } = this.canvas;
    for (const n of this.npcs) {
      const c = n.c;
      if (!c.alive || c.hidden) continue;
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      if (p.x < 0 || p.x > w || p.y < 0 || p.y - c.def.pickBox[1] * this.scale > h) continue;
      if (n.who) {
        j.seePerson(n.who.id, n.who.def, n.key, n.variant, this.placeOf(c.pos));
        this.pictures.set(`p:${n.who.id}`, [c.anim.sheet, ...c.anim.layers]);
      } else {
        j.seeCreature(n.key, n.variant, this.placeOf(c.pos));
        this.pictures.set(`c:${n.key}/${n.variant}`, [c.anim.sheet]);
        // A wisp seen leading the player on (ai.ts, lure).
        if (n.brain instanceof Brain && n.brain.mode === "lure") j.saw(n.key, "lure");
      }
    }
    // Plants that can be foraged, near enough to know them.
    const me = this.player.pos;
    for (const list of [this.plants, this.bushes]) {
      for (const prop of list.values()) {
        if (Math.abs(prop.pos.x - me.x) > PLANT_KNOW || Math.abs(prop.pos.y - me.y) > PLANT_KNOW) continue;
        if (Math.hypot(prop.pos.x - me.x, prop.pos.y - me.y) <= PLANT_KNOW) j.seePlant(prop.asset.meta.name, this.placeOf(prop.pos));
      }
    }
    for (const s of this.hero.bag) if (s) j.item(s.id);
    for (const id of Object.values(this.hero.worn)) if (id) j.item(id);
  }

  /** A plant's picture for the almanac: the first unpicked variant of the landscape prop of
   *  that name. */
  private plantArt(name: string): { image: HTMLImageElement; x: number; y: number; w: number; h: number } | null {
    const asset = Object.values(this.landscape.assets).find((a) => a.meta.name === name);
    if (!asset) return null;
    const v = asset.meta.variants[baseVariants(asset.meta)[0] ?? 0];
    return v ? { image: asset.image, x: v.x, y: v.y, w: v.w, h: v.h } : null;
  }

  /** Sheets to draw someone or something from, for the almanac: as last seen on screen, or
   *  their kind's sheet (loaded on asking; null until it is). */
  private picture(kind: SheetKey, variant: string, person?: string): SpriteSheet[] | null {
    const live = this.pictures.get(person ? `p:${person}` : `c:${kind}/${variant}`);
    if (live) return live;
    if (!this.sheets[kind]) {
      if (SHEETS[kind]) this.sheet(kind).catch(() => {});
      return null;
    }
    return [this.sheetIn(kind, variant)];
  }

  // ------------------------------------------------------------ saving

  private slots(): SlotInfo[] {
    return Array.from({ length: SLOTS }, (_, i) => {
      const s = readSlot(i);
      if (!s) return { summary: null };
      const summary = `Level ${s.hero.level} ${s.hero.name} · ${s.mapName}`;
      return { name: s.name, summary, savedAt: s.savedAt, stale: s.version !== SAVE_VERSION };
    });
  }

  /** A save's name when the player gives none: who and where. */
  private defaultSaveName(): string {
    return `${this.hero.name} at ${this.mapName}`;
  }

  private saveSlot(slot: number, name: string): void {
    this.noteWild();
    const snapshot: Snapshot = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      name,
      map: this.map.data.id,
      mapName: this.mapName,
      pos: { ...this.player.pos },
      hp: this.player.alive ? this.player.hp : this.player.maxHp,
      hero: this.hero.toJSON(),
      chests: this.chests.toJSON(),
      states: this.saved,
      people: this.people.toJSON(),
    };
    try {
      localStorage.setItem(SLOT_KEY + slot, JSON.stringify(snapshot));
    } catch (err) {
      console.error(err);
      this.note({ text: "Could not save", color: "#ff7a64" });
    }
  }

  private loadSlot(slot: number): void {
    const s = readSlot(slot);
    const hero = s && Hero.from(s.hero);
    if (!s || !hero) return;
    this.restore(hero, Chests.from(s.chests), People.from(s.people), s.states, s.map, s.pos, s.hp);
  }

  /** The menu as the game starts: Continue (or Play, for a first game), load, new, help. */
  showTitle(returning: boolean): void {
    this.menu.show({ returning });
  }

  /** Back to the start, with a new character, chests as defined and gates as built. */
  private newGame(): void {
    this.restore(Hero.fresh(), new Chests(), new People(), {}, this.world.start.map, null, null);
  }

  /** Replaces the game in progress (and its autosave) and puts the player in a map. */
  private restore(
    hero: Hero, chests: Chests, people: People, states: Snapshot["states"], map: string, pos: Vec2 | null, hp: number | null,
  ): void {
    this.endTalk();
    this.talkTarget = null;
    this.trading = null;
    for (const n of this.npcs) n.slot = undefined;  // the game left behind is not noted in the new one
    for (const n of this.npcs) n.horse = undefined;
    if (this.player) this.player.mount = null;  // its horse is the old game's
    this.ridden = null;
    this.hero = hero;
    this.chests = chests;
    this.people = people;
    this.people.save();
    this.pictures.clear();
    this.kept = null;  // the game left behind's map is not this one's
    this.outside = null;
    this.closeBook();
    this.book.forget();
    this.saved = states;
    this.shutChest();
    this.heroSaved = "";
    this.saveHero();
    this.chests.save();
    this.saveStates();
    this.changeMap(map, pos, () => {
      this.spawnPlayer(this.map.nearestClear(pos ?? this.map.spawn, 0.4));
      if (hp !== null) this.player.hp = Math.min(hp, this.player.maxHp);
    });
  }

  // ------------------------------------------------------------ character sheet

  /** A line floating up over the player (level ups, loot, messages from the panel). */
  note(n: Note): void {
    // Stagger notes that arrive together so they do not overlap.
    const stacked = this.floaters.filter((f) => f.t < 0.25).length;
    this.floaters.push({
      pos: { ...this.player.pos },
      text: n.text,
      color: n.color ?? "#e8e0c8",
      t: -0.25 * stacked,
      big: !!n.big,
    });
  }

  /** The player's max HP and stealth from the character sheet, after it changes. */
  private syncHero(): void {
    // A bag or chest come into the bag or gone from it: the bag grows or shrinks.
    this.hero.refit();
    const p = this.player;
    if (!p) return;
    p.maxHp = this.hero.maxHp;
    p.hp = Math.min(p.hp, p.maxHp);
    p.sneakScale = this.hero.sneakScale;
    p.veil = this.hero.veil;
    p.wades = !!this.hero.charm.wade;
    this.dress(p, this.hero, this.playerOutfit);
    if (p.mount && this.riderSheet) {
      this.recolourBody(p.mount.rider, this.riderSheet, this.hero, this.riderOutfit);
      this.dressLayers(p.mount.rider, this.riderSheet, this.hero.layers(), this.riderOutfit);
      p.mount.speed = this.hero.rideSpeed;
    }
  }

  /** Draws a character (the player or a companion) in the gear of a kit, and gives it that
   *  kit's weapon: colours, gear layers, attack and animations, each only when it changed. */
  private dress(c: Character, kit: Hero, o: Outfit): void {
    this.arm(c, kit, o);
    // The weapon's skill quickens its attack (from its kind's pace), and a potion of swiftness the legs.
    const rate = kit.attackRate * (WEAPONS[kit.weapon].pace ?? 1);
    const legs = kit.swiftness;
    const boost: Record<string, number> = { [c.attack.state]: rate };
    // The same shot loosed crouched (character.ts, STALK) is as quick.
    if (c.attack.state === "shoot") boost[STALK.shoot] = rate;
    if (legs !== 1) for (const s of Object.keys(c.anim.sheet.meta.move_speed_world_units_per_s ?? {})) boost[s] = legs;
    if (JSON.stringify(boost) !== JSON.stringify(c.anim.boost)) c.anim.boost = boost;
    this.recolourBody(c.anim, this.sheets.explorer!, kit, o);
    this.dressLayers(c.anim, this.sheets.explorer!, this.layersFor(c, kit), o);
  }

  /** Gives a character the attack and animations of the weapon in hand, when it changes: an
   *  axe chops, a staff is held in both hands, a bow shoots. A guard already showing turns
   *  into the new weapon's guard. */
  private arm(p: Character, kit: Hero, o: Outfit): void {
    const kind = kit.weapon;
    const key = `${kind}|${kit.shoots}|${kit.worn.main ?? ""}`;
    if (key === o.weapon) return;
    o.weapon = key;
    const guarding = Object.values(WEAPONS).some((w) => p.anim.state === (w.states.guard ?? "guard"));
    // A charged staff or wand shoots from as far as a bow (how near a clicked target the player
    // walks before loosing).
    let base = kit.charged && kit.shoots ? { ...WEAPONS[kind].attack, range: WEAPONS.bow.attack.range } : WEAPONS[kind].attack;
    // A weapon's magic may carry its reach further or cut through more than one (gear.ts).
    const edge = kit.edge;
    if (edge && !WEAPONS[kind].shot && (edge.hits || edge.reach)) base = { ...base, hits: edge.hits ?? base.hits, range: base.range + (edge.reach ?? 0) };
    p.attack = p === this.player ? base : { ...base, cooldown: 0.35 };
    p.anim.alias = WEAPONS[kind].states;
    if (guarding) p.anim.set("guard");
  }

  /** Recolours a character's sheet for the gear worn (and their own colours), when it changes. */
  /** Recolours a base sheet (the explorer's, or the rider's) for a kit's looks, onto `anim`. */
  private recolourBody(anim: Animator, base: SpriteSheet, kit: Hero, o: Outfit): void {
    const look = kit.look();
    const key = `${base.meta.image}|${JSON.stringify(look)}`;
    if (key === o.look) return;
    o.look = key;
    let sheet = this.lookSheets.get(key);
    if (sheet) this.lookSheets.delete(key);  // re-added below as the most recent
    else sheet = recolourWith(base, look, "outfit");
    this.lookSheets.set(key, sheet);
    while (this.lookSheets.size > LOOK_CACHE) this.lookSheets.delete(this.lookSheets.keys().next().value!);
    anim.sheet = sheet;
  }

  /** The gear layers a character shows: what the kit wears, and while fishing the rod in
   *  place of the weapon (the explorer's "rod" layer). */
  private layersFor(c: Character, kit: Hero): { layer: string; look?: Look }[] {
    const worn = kit.layers();
    if (c !== this.player || this.work?.kind !== "fish") return worn;
    const weapon = ITEMS[kit.worn.main ?? ""]?.layer;
    return [...worn.filter((w) => w.layer !== weapon), { layer: "rod" }];
  }

  /**
   * Loads (once) and recolours the gear layers worn, then draws the player with them: one layer
   * as it is, several merged into one sheet by depth (layers.ts), so a shield shows in front of
   * or behind a mail shirt as it should.
   */
  private dressLayers(anim: Animator, base: SpriteSheet, worn: { layer: string; look?: Look }[], o: Outfit): void {
    const key = `${base.meta.image}|${JSON.stringify(worn)}`;
    if (key === o.layers) return;
    o.layers = key;
    const names = base.meta.layers ?? {};
    const parts = worn.map(async (w): Promise<DepthLayer | null> => {
      const file = names[w.layer];
      const id = `${file}|${JSON.stringify(w.look ?? {})}`;
      const ready = this.layerSheets.get(id);
      if (ready) return ready;
      if (!file) {
        console.warn(`${base.meta.image} has no layer ${w.layer}; rebuild it (sprite_generator)`);
        return null;
      }
      let load = this.layerLoads.get(file);
      if (!load) {
        load = loadLayer(file);
        load.catch(() => this.layerLoads.delete(file));
        this.layerLoads.set(file, load);
      }
      const { sheet: plain, depth } = await load;
      const sheet = w.look ? recolourWith(plain, w.look, id) : plain;
      const part: DepthLayer = {
        sheet,
        // Pixels are only needed to merge several layers; read them once, when first worn.
        color: pixelsOf(sheet.image),
        depth: depth ? pixelsOf(depth) : pixelsOf(sheet.image),
      };
      this.layerSheets.set(id, part);
      return part;
    });
    Promise.all(parts)
      .then((loaded) => {
        // Only if the outfit is still the one this was loading for.
        if (o.layers !== key) return;
        const layers = loaded.filter((l): l is DepthLayer => !!l);
        if (layers.length <= 1) {
          anim.layers = layers.map((l) => l.sheet);
          return;
        }
        let merged = this.mergedLayers.get(key);
        if (!merged) {
          merged = mergeLayers(layers, "outfit");
          this.mergedLayers.set(key, merged);
          while (this.mergedLayers.size > LOOK_CACHE) this.mergedLayers.delete(this.mergedLayers.keys().next().value!);
        }
        anim.layers = [merged];
      })
      .catch((err) => console.error(err));
  }

  // ---------------------------------------------------------------- riding

  /** Up on a horse: it leaves the map's NPCs and carries the player (Character.mount), drawn
   *  under the rider sheet in the player's gear. Any weapon is put away. */
  private mountUp(npc: Npc): void {
    const p = this.player;
    if (!this.riderSheet || p.mount) return;
    this.stopWork();
    if (p.armed) {
      p.anim.set("idle");
      p.armed = false;
    }
    p.crouched = false;
    this.npcs = this.npcs.filter((n) => n !== npc);
    this.ridden = npc;
    // Away from its spawn from now on (People.horses), until got down near it.
    if (npc.horse) {
      const home = npc.stable ?? npc.home;
      this.people.horses[npc.horse] ??= {
        kind: npc.key, map: this.map.data.id, x: npc.c.pos.x, y: npc.c.pos.y, left: this.people.clock,
        variant: npc.variant, home: [home.x, home.y],
      };
      npc.slot = undefined;
    }
    p.pos = { ...npc.c.pos };
    const horse = new Animator(npc.c.anim.sheet, npc.c.def.animSpeed);
    const rider = new Animator(this.riderSheet);
    horse.facing = rider.facing = p.anim.facing = npc.c.anim.facing;
    const tune = npc.c.def.animSpeed;
    p.mount = {
      horse, rider, radius: npc.c.radius, stride: HORSE_STRIDE, speed: { ...RIDE_SPEED },
      tune: { walk: tune.walk ?? 1, run: tune.run ?? 1 },
    };
    this.riderOutfit = newOutfit();
    this.syncHero();
  }

  /** Down from the horse: the player steps off to its left, and the horse stays where it
   *  stands (on this map, grazing about there). */
  private dismount(): void {
    const p = this.player;
    const npc = this.ridden;
    p.mount = null;
    this.ridden = null;
    if (!npc) return;
    const ahead = facingVector(p.anim.facing);
    npc.c.pos = { ...p.pos };
    npc.c.anim.facing = p.anim.facing;
    npc.c.anim.set("idle");
    npc.c.moveDir = { x: 0, y: 0 };
    npc.home = { ...p.pos };
    if (npc.brain instanceof AnimalBrain) npc.brain.home = { ...p.pos };
    const h = npc.horse ? this.people.horses[npc.horse] : undefined;
    if (h && npc.horse) {
      // Got down near its spawn, it is home; anywhere else it stays where it was left.
      const here = this.map.data.id;
      const homeMap = npc.horse.startsWith(`${here}/`);
      const stable = npc.stable;
      if (homeMap && stable && Math.hypot(p.pos.x - stable.x, p.pos.y - stable.y) < HOME_NEAR) {
        delete this.people.horses[npc.horse];
        npc.slot = npc.horse.slice(here.length + 1);
        npc.home = { ...stable };
        if (npc.brain instanceof AnimalBrain) {
          npc.brain.home = { ...stable };
          npc.brain.keep = npc.keep = this.spawnKeep(npc.slot);
        }
      } else {
        Object.assign(h, { map: here, x: p.pos.x, y: p.pos.y, left: this.people.clock, hp: undefined });
        npc.slot = homeMap ? npc.horse.slice(here.length + 1) : undefined;
        if (npc.brain instanceof AnimalBrain) npc.brain.keep = npc.keep = this.strayKeep(h, npc.keep?.acts);
      }
    }
    this.npcs.push(npc);
    p.pos = this.map.nearestClear({ x: p.pos.x + ahead.y * 0.9, y: p.pos.y - ahead.x * 0.9 }, p.radius);
    if (p.alive) p.anim.set("idle");
  }

  // ---------------------------------------------------------------- trades

  /**
   * The trade work a click at a canvas point would start: a carcass to butcher or skin, a
   * tree to cut, or water to fish. A string says why it cannot be done (no knife), and null
   * means there is no work there, or none the player knows (an untaught trade is ignored).
   */
  private jobAt(cssX: number, cssY: number): Work | string | null {
    const h = this.hero;
    if (this.player.mount) return null;
    const fresh = { t: 0, need: 0, swing: 0 };
    const body = this.pickCarcass(cssX, cssY);
    // The player's arrows in a body are pulled out first (then it is worked, if it can be).
    if (body && this.stuck.has(body)) return { kind: "arrows", body, ...fresh };
    if (body && body.def.remains) return this.picked.has(body) ? null : { kind: "remains", body, ...fresh };
    if (body) {
      const skill = this.dressSkills(body)[0];
      if (!skill) return null;
      return h.hasTool("knife") ? { kind: "dress", body, skill, ...fresh } : "You need a knife";
    }
    // A tree, a shrub or a plant: an axe in hand cuts wood (the tree under the pointer, not
    // what grows at its foot); with no axe in hand, gather from it. Wood is never cut with an
    // axe left in the bag.
    const tree = this.pickTree(cssX, cssY);
    const plant = this.pickPlant(cssX, cssY);
    if (h.weapon === "axe" && h.knows("woodcutting")) {
      const wood = tree ?? (plant && WOOD[plant.asset.meta.name] ? plant : null);
      if (wood) return (this.treeLoads.get(wood) ?? TREE_LOADS) <= 0 ? "Cut out for now" : { kind: "chop", prop: wood, ...fresh };
    }
    const prop = plant && (!tree || plant.pos.x + plant.pos.y >= tree.pos.x + tree.pos.y) ? plant : tree;
    if (prop) {
      const def = PLANTS[prop.asset.meta.name];
      if (def) return this.forageJob(prop, def);
      if (!WOOD[prop.asset.meta.name] || !h.knows("woodcutting")) return null;
      return h.hasTool("axe") ? "Take the axe in your hand to cut wood" : "You need an axe";
    }
    const w = this.mouseToWorld(cssX, cssY);
    if (h.knows("fishing") && this.waterDepth(w) >= FISH_DEPTH) {
      if (!h.hasTool("rod")) return h.count("fishing_rod") ? "Hold the fishing rod in your hand" : "You need a fishing rod";
      const stand = this.map.nearestClear(w, this.player.radius);
      if (Math.hypot(stand.x - w.x, stand.y - w.y) > castReach(h.skill("fishing"))) return "Too far out to cast";
      return { kind: "fish", spot: w, ...fresh };
    }
    return null;
  }

  /** A dead creature under the pointer that gives meat or a hide, or something to take by
   *  hand (`remains`). */
  private pickCarcass(cssX: number, cssY: number): Character | null {
    const mx = cssX * this.dpr;
    const my = cssY * this.dpr;
    const cam = this.camScreen();
    const s = this.scale;
    let best: Character | null = null;
    for (const n of this.npcs) {
      const c = n.c;
      if (c.alive || !(c.def.carcass || (c.def.remains && !this.picked.has(c)) || this.stuck.has(c)) || c.opacity < 0.5) continue;
      // A body lies flat: its box is wide and low around the feet.
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      const hw = Math.max(c.def.pickBox[0], c.def.pickBox[1] * 0.6) * s;
      if (mx < p.x - hw || mx > p.x + hw || my < p.y - c.def.pickBox[1] * 0.5 * s || my > p.y + 10 * s) continue;
      if (!best || c.pos.x + c.pos.y > best.pos.x + best.pos.y) best = c;
    }
    return best;
  }

  /** Foraging a plant, or why it can't be done now. */
  private forageJob(prop: Prop, plant: PlantDef): Work | string {
    const small = !!prop.asset.meta.decor;
    if (this.regrowing(prop)) return "Picked over for now";
    if (this.hero.skill("foraging") < firstLevel(plant)) return "You don't know what to take from it";
    const stand = this.map.nearestClear(prop.pos, this.player.radius);
    if (Math.hypot(stand.x - prop.pos.x, stand.y - prop.pos.y) > FORAGE_REACH + (prop.asset.meta.collision_radius ?? 0)) return "Out of reach";
    return { kind: "forage", prop, plant, small, t: 0, need: 0, swing: 0 };
  }

  /** Has a plant been gathered, and not yet grown back (or borne again)? */
  private regrowing(prop: Prop): boolean {
    return (this.people.foraged[this.map.data.id]?.[prop.index!] ?? 0) > this.people.clock;
  }

  /** Marks a plant gathered until it grows back, `hours` from now. A small one leaves the
   *  ground until then. */
  private pickedOver(prop: Prop, hours: number): void {
    (this.people.foraged[this.map.data.id] ??= {})[prop.index!] = this.people.clock + hours;
    if (prop.asset.meta.decor) this.terrain.refresh(prop);
    else this.showPicked(prop, true);
  }

  /** A shrub, tree or log shown picked over (its "picked" state, built in the landscape
   *  pipeline: berries gone, bark blazed, fungi cut away) or grown again. Its shadow in the
   *  ground follows. */
  private showPicked(prop: Prop, picked: boolean): void {
    const m = prop.asset.meta;
    const state = picked ? PICKED : m.default_state;
    if (!state || !m.states?.[state] || prop.state === state) return;
    const before = prop.variant;
    setState(this.map, prop, state);
    this.terrain.refresh(prop, before);
  }

  /** Plants on this map that have grown back come back into the ground. */
  private regrow(): void {
    const picked = this.people.foraged[this.map.data.id];
    if (!picked) return;
    for (const [k, until] of Object.entries(picked)) {
      if (until > this.people.clock) continue;
      delete picked[+k];
      const prop = this.plants.get(+k);
      if (prop) this.terrain.refresh(prop);
      const bush = this.bushes.get(+k);
      if (bush) this.showPicked(bush, false);
    }
  }

  /**
   * A plant under the pointer that can be foraged: a shrub (on its opaque pixels) or a tree (on
   * its trunk: a click on the crown passes through to what is behind, landscape.ts), or a
   * small plant in the ground (near its middle: they are tiny, so a little way round counts too,
   * and the nearest to the pointer wins). The front-most of the two.
   */
  /** Is a ground point on a prop lying along the ground (a fallen log or trunk: one with a
   *  collision box, not a building), or within LOG_PICK of it? A log seen from above is a thin
   *  sliver of pixels, so its whole length on the ground answers a click. */
  private onLog(prop: Prop, at: Vec2): boolean {
    const box = prop.asset.meta.collision_box;
    if (!box || prop.asset.meta.structure) return false;
    const u = yawOffset(1, 0, prop.variant.yaw);
    const v = yawOffset(0, 1, prop.variant.yaw);
    const dx = at.x - prop.pos.x;
    const dy = at.y - prop.pos.y;
    return Math.abs(dx * u.x + dy * u.y) <= box[0] / 2 + LOG_PICK && Math.abs(dx * v.x + dy * v.y) <= box[1] / 2 + LOG_PICK;
  }

  private pickPlant(cssX: number, cssY: number): Prop | null {
    const cam = this.camScreen();
    const sx = (cssX * this.dpr - this.canvas.width / 2) / this.scale + cam.x;
    const sy = (cssY * this.dpr - this.canvas.height / 2) / this.scale + cam.y;
    const ground = this.mouseToWorld(cssX, cssY);
    let large: Prop | null = null;
    for (const prop of this.props) {
      if (!PLANTS[prop.asset.meta.name]) continue;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      if (!treeHitAt(prop.asset, prop.variant, sx - at.x, sy - at.y) && !this.onLog(prop, ground)) continue;
      if (!large || prop.pos.x + prop.pos.y > large.pos.x + large.pos.y) large = prop;
    }
    // In zoom-1 pixels: a few screen pixels round it, whatever the zoom.
    const pad = PLANT_PICK * 0.5 + (PLANT_PICK * 0.5) / this.scale;
    let small: Prop | null = null;
    let near = Infinity;
    for (const prop of this.plants.values()) {
      const v = prop.variant;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      const dx = Math.abs(sx - (at.x - v.anchor[0] + v.w / 2));
      const dy = Math.abs(sy - (at.y - v.anchor[1] + v.h / 2));
      if (dx > v.w / 2 + pad || dy > v.h / 2 + pad || this.regrowing(prop)) continue;
      const d = Math.hypot(dx, dy);
      if (d < near) {
        near = d;
        small = prop;
      }
    }
    if (!small || !large) return small ?? large;
    return small.pos.x + small.pos.y >= large.pos.x + large.pos.y ? small : large;
  }

  /** A tree (by its trunk) or fallen trunk under the pointer that can be cut for wood. */
  private pickTree(cssX: number, cssY: number): Prop | null {
    const cam = this.camScreen();
    const sx = (cssX * this.dpr - this.canvas.width / 2) / this.scale + cam.x;
    const sy = (cssY * this.dpr - this.canvas.height / 2) / this.scale + cam.y;
    const ground = this.mouseToWorld(cssX, cssY);
    let best: Prop | null = null;
    for (const prop of this.props) {
      if (!WOOD[prop.asset.meta.name]) continue;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      if (!treeHitAt(prop.asset, prop.variant, sx - at.x, sy - at.y) && !this.onLog(prop, ground)) continue;
      if (!best || prop.pos.x + prop.pos.y > best.pos.x + best.pos.y) best = prop;
    }
    return best;
  }

  /** The trades the player could still work on a carcass, butchery first. */
  private dressSkills(c: Character): ("butchery" | "skinning")[] {
    const k = c.def.carcass;
    const done = this.carcasses.get(c)?.done ?? [];
    const out: ("butchery" | "skinning")[] = [];
    if (k?.meat && this.hero.knows("butchery") && !done.includes("butchery")) out.push("butchery");
    if (k?.hide && this.hero.knows("skinning") && !done.includes("skinning")) out.push("skinning");
    return out;
  }

  /** Carcasses the player could still work lie on (up to CARCASS_KEEP seconds) instead of
   *  fading away. */
  private keepCarcasses(dt: number): void {
    for (const n of this.npcs) {
      const c = n.c;
      if (c.alive || !(c.def.carcass || this.stuck.has(c))) continue;
      let k = this.carcasses.get(c);
      if (!k) this.carcasses.set(c, (k = { done: [], age: 0 }));
      k.age += dt;
      const working = (this.work?.kind === "dress" || this.work?.kind === "arrows") && this.work.body === c;
      if (working || (k.age < CARCASS_KEEP && (this.dressSkills(c).length || this.stuck.has(c)))) c.deadTime = Math.min(c.deadTime, 9);
    }
    for (const c of this.carcasses.keys()) if (c.alive || !this.characters.includes(c)) this.carcasses.delete(c);
    // Arrows in a body gone from the map (faded, or left) are lost with it.
    for (const c of this.stuck.keys()) if (!this.characters.includes(c)) this.stuck.delete(c);
  }

  /** Where the player walks to do a job. */
  private workStand(job: Work): Vec2 {
    const r = this.player.radius;
    if (job.kind === "fish") return this.map.nearestClear(job.spot, r);
    if (job.kind === "chop" || job.kind === "forage") return this.map.nearestClear(job.prop.pos, r);
    return { ...job.body.pos };
  }

  private inReach(job: Work): boolean {
    const p = this.player.pos;
    const at = this.workAt(job);
    const reach = job.kind === "fish" ? castReach(this.hero.skill("fishing")) : job.kind === "chop" ? CHOP_REACH + (job.prop.asset.meta.collision_radius ?? 0)
      : job.kind === "forage" ? FORAGE_REACH + (job.prop.asset.meta.collision_radius ?? 0) + 0.15 : DRESS_REACH;
    return Math.hypot(at.x - p.x, at.y - p.y) <= reach;
  }

  /** Where a job is worked: the water, the tree or plant, the carcass. */
  private workAt(job: Work): Vec2 {
    return job.kind === "fish" ? job.spot : job.kind === "dress" || job.kind === "remains" || job.kind === "arrows" ? job.body.pos : job.prop.pos;
  }

  /** Starts a job. `again` for a line cast again by itself (after a catch or a lost fish),
   *  which does not say again which water it is in. */
  private startWork(job: Work, again = false): void {
    const p = this.player;
    const h = this.hero;
    const at = this.workAt(job);
    p.face({ x: at.x - p.pos.x, y: at.y - p.pos.y });
    // A weapon is put away for the work, except an axe in hand for a tree.
    if (p.armed && !(job.kind === "chop" && h.weapon === "axe")) p.toggleWeapon();
    if (job.kind === "fish") {
      // Say which water, and what the spot is like, when the player casts: what bites depends
      // on them. A line cast again by itself says nothing.
      const w = this.map.watersAt(job.spot.x, job.spot.y);
      if (w && !again) this.note({ text: `Fishing ${w.name}`, color: "#9fc8d8" });
      if (w) this.people.journal.fished(w.name, w.kind, this.placeOf(job.spot));
      job.at = this.fishingSpot(job.spot) ?? undefined;
      if (job.at && !again) this.saySpot(job.at);
      const [lo, hi] = FISH_WAIT;
      job.need = (lo + this.rng() * (hi - lo)) * workScale(h.skill("fishing"), 0.02, 0.35) * (job.at ? biteScale(job.at) : 1);
      job.cast = { phase: "wait", t: 0, until: job.need, bounces: [], takes: true, how: "sink", dir: { x: 1, y: 0 }, from: this.fishFrom(job.spot), fish: this.comingFish(job.spot) };
      // Fished out: the line can go in, but nothing comes to it (until the fish are back).
      if (this.fishLeft(job.spot) < 0.5) {
        job.cast.until = Infinity;
        if (!again) this.note({ text: "Fished out here: nothing will bite", color: "#c9b994" });
      }
    } else if (job.kind === "chop") job.need = CHOP_TIME * workScale(h.skill("woodcutting"), 0.02, 0.35);
    else if (job.kind === "forage") job.need = FORAGE_TIME[job.small ? "small" : "large"] * workScale(h.skill("foraging"), 0.02, 0.4);
    else if (job.kind === "remains") job.need = REMAINS_TIME;
    else if (job.kind === "arrows") job.need = PULL_TIME;
    else job.need = DRESS_TIME * workScale(h.skill(job.skill), 0.025, 0.3);
    job.t = 0;
    job.swing = 0;
    this.work = job;
  }

  private stopWork(): void {
    this.work = null;
    // Up from kneeling, or the rod put away.
    const p = this.player;
    if (p.anim.state === "fish" || p.anim.state === "kneel") p.anim.send("stop");
  }

  private updateWork(dt: number): void {
    const job = this.work!;
    const p = this.player;
    job.t += dt;
    // Fishing stands with the rod out; butchering and skinning kneel to the carcass (once the
    // weapon is away, as these start from standing).
    // Gathering from anything low (a flower, a bush, a log) kneels too; from a tree, stands.
    const low = job.kind === "forage" && job.prop.variant.h < LOW_PLANT;
    const pose = job.kind === "fish" ? "fish" : job.kind === "dress" || job.kind === "remains" || job.kind === "arrows" || low ? "kneel" : null;
    if (pose && p.anim.state !== pose && p.anim.accepts(pose)) p.anim.send(pose);
    if (job.kind === "chop") {
      if (!this.props.includes(job.prop)) return this.stopWork();
      // With the axe in hand, swing it at the trunk now and then.
      if (this.hero.weapon === "axe" && (job.swing -= dt) <= 0 && !p.isAttacking) {
        p.tryAttack({ x: job.prop.pos.x - p.pos.x, y: job.prop.pos.y - p.pos.y });
        job.swing = 1.2;
      }
    }
    if ((job.kind === "dress" || job.kind === "remains" || job.kind === "arrows") && !this.characters.includes(job.body)) return this.stopWork();
    if (job.kind === "forage" && this.regrowing(job.prop)) return this.stopWork();
    if (job.kind === "fish") return this.updateCast(job, dt);
    if (job.t < job.need) return;
    if (job.kind === "forage") {
      // One gathering per click: click again for more while the plant has any.
      this.gather(job);
      this.stopWork();
    } else if (job.kind === "chop") {
      const left = (this.treeLoads.get(job.prop) ?? TREE_LOADS) - 1;
      this.treeLoads.set(job.prop, left);
      const ok = this.cutWood(job.prop);
      if (ok && left > 0) this.startWork({ ...job });
      else {
        if (ok) this.note({ text: "Cut out for now", color: "#c9b994" });
        this.stopWork();
      }
    } else if (job.kind === "arrows") {
      // Pulled out, as many as the bag takes; then on to its butchery or skinning, if any.
      const st = this.stuck.get(job.body) ?? {};
      for (const [id, n] of Object.entries(st)) {
        const got = this.hero.add(id, n);
        if (got) this.note({ text: `${got > 1 ? `${got} ` : ""}${ITEMS[id].name}`, color: "#ecd27a" });
        if (got < n) st[id] = n - got;
        else delete st[id];
      }
      if (Object.keys(st).length) this.note({ text: "Bag is full", color: "#ff7a64" });
      else this.stuck.delete(job.body);
      this.syncHero();
      const skill = this.dressSkills(job.body)[0];
      if (!this.stuck.has(job.body) && skill && this.hero.hasTool("knife")) this.startWork({ kind: "dress", body: job.body, skill, t: 0, need: 0, swing: 0 });
      else if (!this.stuck.has(job.body) && job.body.def.remains && !this.picked.has(job.body)) this.startWork({ kind: "remains", body: job.body, t: 0, need: 0, swing: 0 });
      else this.stopWork();
    } else if (job.kind === "remains") {
      const r = job.body.def.remains!;
      if (this.take(r.item, r.qty ?? 1, `Gathered: ${job.body.def.name}`)) {
        // Nothing is left of it: the body fades out over a moment.
        this.picked.add(job.body);
        job.body.deadTime = Math.max(job.body.deadTime, CORPSE_SECS - 0.5);
      }
      this.stopWork();
    } else {
      this.carcasses.get(job.body)?.done.push(job.skill);
      const ok = job.skill === "butchery" ? this.butcher(job.body) : this.skin(job.body);
      const next = this.dressSkills(job.body)[0];
      if (ok && next) this.startWork({ ...job, skill: next });
      else this.stopWork();
    }
  }

  /** Puts goods in the bag with a note; false when the bag is full. */
  private take(id: string, qty = 1, source?: string): boolean {
    const n = this.hero.add(id, qty);
    if (n && source) this.people.journal.item(id, source, n);
    if (n) this.note({ text: `${n > 1 ? `${n} ` : ""}${ITEMS[id].name}`, color: "#ecd27a" });
    if (n < qty) {
      this.note({ text: "Bag is full", color: "#ff7a64" });
      return false;
    }
    return true;
  }

  /** The cast's phases: waiting, a nibble, the take (see Cast). */
  private updateCast(job: Work & { kind: "fish" }, dt: number): void {
    const c = job.cast!;
    c.t += dt;
    // A line in fished-out water waits on; once the fish are back, one comes in the usual time.
    if (c.until === Infinity && this.fishLeft(job.spot) >= 0.5) c.until = c.t + job.need;
    if (c.t < c.until) return;
    const level = this.hero.skill("fishing");
    const ways = c.fish.ways;
    const angle = this.rng() * Math.PI * 2;
    const away = { how: this.rng() < 0.6 ? "sink" : "drift", dir: { x: Math.cos(angle), y: Math.sin(angle) } } as const;
    if (c.phase === "wait" && this.rng() < ways.grab) {
      // A bold one: no nibbling, it takes the bait at once.
      Object.assign(c, { phase: "take", t: 0, until: strikeWindow(level), ...away });
    } else if (c.phase === "wait") {
      // A fish comes to the bait: a few bounces, some way apart, for as long as its kind
      // nibbles.
      const [lo, hi] = ways.nibble;
      const until = lo + this.rng() * (hi - lo);
      const bounces: number[] = [];
      for (let at = 0.1 + this.rng() * 0.3; at < until - 0.25; at += 0.35 + this.rng() * 0.6) bounces.push(at);
      Object.assign(c, { phase: "nibble", t: 0, until, bounces, takes: this.rng() >= ways.leaves, ...away });
    } else if (c.phase === "nibble") {
      if (c.takes) Object.assign(c, { phase: "take", t: 0, until: strikeWindow(level) });
      else {
        // It swims off, back the way it came; another comes in a while.
        Object.assign(c, { phase: "wait", t: 0, until: 2 + this.rng() * 4, gone: { dir: c.from, t: 0, fish: c.fish },
          from: this.fishFrom(job.spot), fish: this.comingFish(job.spot) });
      }
    } else {
      // Not struck in time: it spits the hook, mostly.
      if (this.rng() < LATE_LAND) {
        this.note({ text: "It hooked itself", color: "#9fc8d8" });
        this.recast(job, this.landFish(job));
      } else {
        this.note({ text: "Too slow: it took the bait and was gone", color: "#c9b994" });
        this.practise("fishing", 1);
        this.recast(job, this.spendFish(job.spot));
      }
    }
  }

  /** Strikes (a click on the water, or Space): lands the fish if it has taken the bait, loses
   *  it if it is only nibbling, and with nothing there just casts again. A click before the
   *  take casts again where it was (`at`, water in reach). */
  private strike(job: Work & { kind: "fish" }, at?: Vec2 | null): void {
    const c = job.cast!;
    if (c.phase === "take") {
      const quick = Math.max(0, 1 - c.t / c.until);
      if (this.rng() < fishLand(this.hero.skill("fishing"), quick)) return this.recast(job, this.landFish(job));
      this.note({ text: "It slipped the hook", color: "#c9b994" });
      this.practise("fishing", 1);
      if (!this.spendFish(job.spot)) return this.stopWork();
    } else if (c.phase === "nibble") {
      this.note({ text: "Struck too soon: it got away", color: "#c9b994" });
      if (!this.spendFish(job.spot)) return this.stopWork();
    } else if (!at) {
      this.note({ text: "Nothing on the line", color: "#c9b994" });
    }
    if (at && c.phase !== "take") {
      this.player.face({ x: at.x - this.player.pos.x, y: at.y - this.player.pos.y });
      job.spot = at;
      // Cast where the player clicked: a cast of their own, so it says which water it is.
      if (this.work === job) return this.startWork({ ...job, cast: undefined });
    }
    this.recast(job, true);
  }

  /** Water at a click (CSS pixels) deep enough to fish and within a cast of the player. */
  private castSpot(cssX: number, cssY: number): Vec2 | null {
    const w = this.mouseToWorld(cssX, cssY);
    const p = this.player.pos;
    return this.waterDepth(w) >= FISH_DEPTH && Math.hypot(w.x - p.x, w.y - p.y) <= castReach(this.hero.skill("fishing")) ? w : null;
  }

  /** Casts again after a bite, or stops (bag full). */
  private recast(job: Work & { kind: "fish" }, again: boolean): void {
    if (again && this.work === job) this.startWork({ ...job, cast: undefined }, true);
    else this.stopWork();
  }

  /** Does a click (CSS pixels) strike the line: on fishable water, or close by the float? */
  private strikesLine(job: Work & { kind: "fish" }, cssX: number, cssY: number): boolean {
    const w = this.mouseToWorld(cssX, cssY);
    const f = this.floatAt(job);
    const p = this.player.pos;
    return Math.hypot(w.x - f.x, w.y - f.y) < 2.5 || (this.waterDepth(w) >= FISH_DEPTH && Math.hypot(w.x - p.x, w.y - p.y) <= castReach(this.hero.skill("fishing")));
  }

  /** A way for a fish to swim in to the float from: out of fishing water FISH_SHADOW.far off,
   *  away from the bank where it can. */
  private fishFrom(spot: Vec2): Vec2 {
    const p = this.player.pos;
    const out = Math.atan2(spot.y - p.y, spot.x - p.x);
    let best: Vec2 = { x: Math.cos(out), y: Math.sin(out) };
    for (let k = 0; k < 8; k++) {
      const a = out + (this.rng() - 0.5) * Math.PI * (1 + k * 0.15);
      const dir = { x: Math.cos(a), y: Math.sin(a) };
      if (this.waterDepth({ x: spot.x + dir.x * FISH_SHADOW.far, y: spot.y + dir.y * FISH_SHADOW.far }) >= FISH_DEPTH) return dir;
      if (k === 0) best = dir;
    }
    return best;
  }

  /** The shadow of a fish near the float, if one is (world point, the way it faces, opacity):
   *  swimming in over the wait's last seconds, hanging under it while it nibbles, gone down with
   *  the float or drawn off with it, and swimming away after it loses interest. */
  private fishShadow(job: Work & { kind: "fish" }): { at: Vec2; dir: Vec2; a: number; fish: Fish } | null {
    const c = job.cast;
    if (!c) return null;
    const { far, near, alpha } = FISH_SHADOW;
    const fish = c.fish;
    const come = fish.ways.come;
    // A bigger fish hangs a little further from the float, its mouth at the bait.
    const by = near + fish.ways.length * 0.4;
    const at = (dir: Vec2, d: number) => ({ x: job.spot.x + dir.x * d, y: job.spot.y + dir.y * d });
    const inward = (dir: Vec2) => ({ x: -dir.x, y: -dir.y });
    if (c.phase === "wait") {
      const off = c.gone && c.t < c.gone.fish.ways.come ? c.gone : null;
      if (off) {
        const u = c.t / off.fish.ways.come;
        return { at: at(off.dir, by + (far - by) * u), dir: off.dir, a: alpha * (1 - u), fish: off.fish };
      }
      const left = c.until - c.t;
      if (left > come) return null;
      const u = 1 - left / come;  // 0 far off, 1 at the float
      const ease = 1 - (1 - u) * (1 - u);
      return { at: at(c.from, far - (far - by) * ease), dir: inward(c.from), a: alpha * Math.min(1, u * 2.5), fish };
    }
    if (c.phase === "nibble") return { at: at(c.from, by * (0.8 + 0.3 * Math.sin(c.t * 5))), dir: inward(c.from), a: alpha, fish };
    if (c.how === "drift") {
      const f = this.floatAt(job);
      return { at: { x: f.x - c.dir.x * fish.ways.length * 0.4, y: f.y - c.dir.y * fish.ways.length * 0.4 }, dir: c.dir, a: alpha, fish };
    }
    return { at: job.spot, dir: inward(c.from), a: alpha * Math.max(0, 1 - c.t / 0.4), fish };  // down with the float
  }

  /** Where the float is: at the cast, or drawn along by a fish taking the bait. */
  private floatAt(job: Work & { kind: "fish" }): Vec2 {
    const c = job.cast;
    if (!c || c.phase !== "take" || c.how !== "drift") return job.spot;
    const d = FLOAT_DRIFT * c.t;
    return { x: job.spot.x + c.dir.x * d, y: job.spot.y + c.dir.y * d };
  }

  /** A fish on the hook: which fish depends on the water (a lake, a river, the sea...) and the
   *  spot in it (rpg.ts, FishingSpot), and the spot decides how likely a big one is. False when
   *  fishing should stop (bag full). */
  private landFish(job: Work & { kind: "fish" }): boolean {
    const spot = job.spot;
    const level = this.hero.skill("fishing");
    const water = this.map.watersAt(spot.x, spot.y);
    const waters = water?.kind ?? "lake";
    const at = this.spotOrPlain(spot);
    const fish = job.cast!.fish;
    const big = this.rng() < bigChance(level, at);
    const id = big ? `prime_${fish.id}` : fish.id;
    this.practise("fishing", big ? fish.xp * 2 : fish.xp);
    this.people.journal.caught(fish.id, water?.name ?? "the water", waters, this.placeOf(spot), id);
    let list = this.catches.get(this.map.data.id);
    if (!list) this.catches.set(this.map.data.id, (list = []));
    list.push({ x: spot.x, y: spot.y, at: this.people.clock });
    if (list.length > 300) list.shift();
    if (big) this.note({ text: "A big one!", color: "#9fc8d8" });
    const more = this.spendFish(spot);
    return this.take(id) && more;
  }

  /** A fish gone from the water where a point is, caught or lost (it slipped the hook, or was
   *  struck at too soon and fled): it counts against the ground's stock. False when that was
   *  the last of them, and fishing there should stop. */
  private spendFish(spot: Vec2): boolean {
    const left = this.countCatch(spot);
    if (left < 0.5) this.note({ text: "That was the last of them here", color: "#c9b994" });
    else if (left < 1.5) this.note({ text: "Few fish left here", color: "#c9b994" });
    return left >= 0.5;
  }

  /** A cast's spot, or a plain one where the water has no spot data. */
  private spotOrPlain(p: Vec2): FishingSpot {
    const water = this.map.watersAt(p.x, p.y);
    return this.fishingSpot(p) ?? { waters: [water?.kind ?? "lake"], names: [water?.name ?? "the water"], depth: this.waterDepth(p), offshore: 0, haunts: [], pressure: 0 };
  }

  /** The kind of fish that will come to a bait at a point. */
  private comingFish(p: Vec2): Fish {
    return pickFish(this.hero.skill("fishing"), this.rng(), this.spotOrPlain(p));
  }

  /** The fishing ground a point is in (within FISH_REACH of its middle), if fish have been
   *  caught there lately; grounds that have filled up again are forgotten. */
  private groundAt(p: Vec2): FishGround | null {
    const clock = this.people.clock;
    const list = (this.grounds.get(this.map.data.id) ?? []).filter((g) => (g.empty ? g.empty > clock : clock - g.last < FISH_FORGET));
    this.grounds.set(this.map.data.id, list);
    let best: FishGround | null = null;
    for (const g of list) {
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d <= FISH_REACH && (!best || d < Math.hypot(best.x - p.x, best.y - p.y))) best = g;
    }
    return best;
  }

  /** How many fish are left where a point is: none in a fished-out ground (until it fills up
   *  again, FISH_EMPTY seconds on), its stock less those caught in one being fished, and a full
   *  stock in water not fished lately. */
  private fishLeft(p: Vec2): number {
    const g = this.groundAt(p);
    if (!g) return FISH_STOCK[1];
    return g.empty ? 0 : g.stock - g.caught;
  }

  /** Counts a catch in its ground (a new one, with a stock of its own, if the water there has
   *  not been fished lately), and empties the ground at its last fish. Returns how many are left. */
  private countCatch(p: Vec2): number {
    let g = this.groundAt(p);
    if (!g) {
      const [lo, hi] = FISH_STOCK;
      g = { x: p.x, y: p.y, stock: lo + Math.floor(this.rng() * (hi - lo + 1)), caught: 0, last: 0 };
      this.grounds.get(this.map.data.id)!.push(g);
    }
    g.caught++;
    g.last = this.people.clock;
    const left = g.stock - g.caught;
    if (left <= 0) g.empty = this.people.clock + (24 * FISH_EMPTY) / DAY_SECONDS;
    return left;
  }

  /** What a cast at a point lies in, with how hard it has been fished lately. */
  private fishingSpot(p: Vec2): FishingSpot | null {
    const spot = this.map.fishingSpot(p.x, p.y);
    if (!spot) return null;
    const { catch: each, reach, rest } = FISH_PRESSURE;
    let pressure = 0;
    for (const c of this.catches.get(this.map.data.id) ?? []) {
      if (Math.hypot(c.x - p.x, c.y - p.y) > reach) continue;
      pressure += each * Math.exp(-Math.max(0, this.people.clock - c.at) / rest);
    }
    spot.depth = this.waterDepth(p);
    spot.pressure = Math.min(1, pressure);
    return spot;
  }

  /** Says what a cast's spot is like when that changes: fished out, where waters meet, in the
   *  shade, in fast water, deep, or well out. */
  private saySpot(spot: FishingSpot): void {
    const h = (x: string) => spot.haunts.includes(x as never);
    const text = spot.pressure >= 0.5 ? "Fished hard here: they have gone quiet"
      : h("meeting") ? `Where ${spot.names[0]} meets ${spot.names[1]}: fish gather here`
      : h("cover") ? `In the shade of the ${spot.waters[0] === "river" || spot.waters[0] === "brook" ? "bridge" : "boards"}`
      : h("fast") ? "In the fast water"
      : h("deep") ? "Deep water"
      : h("out") ? "Well out from the bank"
      : null;
    if (text) this.note({ text, color: "#9fc8d8" });
  }

  /**
   * One gathering from a plant: a part of it by skill (and hour), now and then two, or spoiled
   * in the picking. A small plant is then gone until it grows back; a larger one is picked over
   * after its loads. True when there is more to gather from it now.
   */
  private gather(job: Work & { kind: "forage" }): boolean {
    const level = this.hero.skill("foraging");
    const { prop, plant } = job;
    const name = prop.asset.meta.name;
    const part = pickPart(plant, level, hourOf(this.people.clock), this.rng());
    if (!part) {
      this.note({ text: "Nothing worth taking at this hour", color: "#c9b994" });
      return false;
    }
    let room = true;
    if (this.rng() < forageSpoil(level)) {
      this.note({ text: job.small ? "Crushed it in the picking" : "Spoiled in the picking", color: "#c9b994" });
      this.practise("foraging", 1);
    } else {
      const had = this.hero.count(part.item);
      room = this.take(part.item, this.rng() < forageDouble(level) ? 2 : 1, `Foraging: ${name}`);
      // Nothing would go in the bag: the plant is left as it was.
      if (this.hero.count(part.item) === had) return false;
      this.practise("foraging", partXp(part, ITEMS[part.item].value));
    }
    if (job.small) {
      const [lo, hi] = SMALL_REGROW;
      this.pickedOver(prop, lo + this.rng() * (hi - lo));
      return false;
    }
    const left = (this.plantLoads.get(prop) ?? plantLoads(plant)) - 1;
    if (left > 0) {
      this.plantLoads.set(prop, left);
      return room;
    }
    this.plantLoads.delete(prop);
    this.pickedOver(prop, plantRegrow(plant));
    this.note({ text: "Picked over for now", color: "#c9b994" });
    return false;
  }

  /** A load of wood from a tree: firewood, and with skill timber or (from a yew) a stave. */
  private cutWood(prop: Prop): boolean {
    const level = this.hero.skill("woodcutting");
    const wood = WOOD[prop.asset.meta.name];
    let xp = 4;
    const from = `Woodcutting: ${prop.asset.meta.name}`;
    let ok = this.take("firewood", this.rng() < Math.min(0.5, 0.02 * level) ? 2 : 1, from);
    if (ok && wood.timber && this.rng() < timberChance(level)) {
      xp += 3;
      ok = this.take("sound_timber", 1, from);
    }
    if (ok && wood.yew && this.rng() < yewChance(level)) {
      xp += 8;
      ok = this.take("yew_stave", 1, from);
    }
    this.practise("woodcutting", xp);
    return ok;
  }

  /** Meat from a carcass: a share of it by skill, some of it prime with practice. */
  private butcher(c: Character): boolean {
    const [id, qty] = c.def.carcass!.meat!;
    const level = this.hero.skill("butchery");
    const n = Math.floor(qty * meatShare(level) + this.rng());
    this.practise("butchery", 3 + 2 * qty);
    if (!n) {
      this.note({ text: "Spoiled in the cutting", color: "#c9b994" });
      return true;
    }
    let prime = 0;
    for (let i = 0; i < n; i++) if (this.rng() < primeChance(level)) prime++;
    const from = `Butchery: ${c.def.name}`;
    return (n - prime === 0 || this.take(id, n - prime, from)) && (prime === 0 || this.take(`prime_${id}`, prime, from));
  }

  /** A carcass's hide: taken off whole, or ruined, by skill; fine with practice. */
  private skin(c: Character): boolean {
    const id = c.def.carcass!.hide!;
    const level = this.hero.skill("skinning");
    if (this.rng() >= hideChance(level)) {
      this.note({ text: "The hide is ruined", color: "#c9b994" });
      this.practise("skinning", 1);
      return true;
    }
    this.practise("skinning", 4 + Math.round(ITEMS[id].value / 4));
    return this.take(this.rng() < primeChance(level) ? `prime_${id}` : id, 1, `Skinning: ${c.def.name}`);
  }

  /** The work under way: a progress bar over the player, and a line out to the float. */
  private drawWork(cam: Vec2): void {
    const job = this.work;
    if (!job) return;
    const ctx = this.ctx;
    const d = this.dpr;
    const s = this.scale;
    const p = this.player;
    const at = this.toCanvas(p.pos.x, p.pos.y, cam);
    if (job.kind === "fish") {
      // The float rocks while waiting, bounces while a fish nibbles, and goes under or is drawn
      // away when it takes the bait.
      const c = job.cast;
      const at0 = this.floatAt(job);
      const f = this.toCanvas(at0.x, at0.y, cam);
      let bob = Math.sin(this.time * 3) * 1 * s;
      let sunk = 0;  // 0 floating, 1 under
      if (c?.phase === "nibble") {
        for (const b of c.bounces) {
          const u = (c.t - b) / 0.22;
          if (u > 0 && u < 1) bob += Math.sin(u * Math.PI) * 2.6 * s;
        }
      } else if (c?.phase === "take" && c.how === "sink") {
        sunk = Math.min(1, c.t / 0.12);
        bob = 3 * s * sunk;
      } else if (c?.phase === "take") {
        bob = 1.6 * s;  // dragged low in the water
      }
      const stir = c && c.phase !== "wait";
      // A fish near the float: a faint dark shape under the water, wriggling as it swims.
      const fish = this.fishShadow(job);
      if (fish && fish.a > 0.01) {
        // Its body as a few overlapping blobs from head to tail, each swung a little further
        // aside by its wriggle (an eel's whole length snakes), narrowing to the tail.
        const w = fish.fish.ways;
        const side = { x: -fish.dir.y, y: fish.dir.x };
        const blobs = w.wag > 2 ? 7 : 4;
        ctx.fillStyle = `rgba(14, 22, 26, ${fish.a})`;
        const px = PIXELS_PER_METER * s;
        for (let k = 0; k < blobs; k++) {
          const u = k / (blobs - 1);  // 0 head, 1 tail
          const along = (0.5 - u) * w.length;
          const swing = Math.sin(this.time * 8 - u * 3) * 0.03 * w.wag * u;
          const c0 = this.toCanvas(fish.at.x + fish.dir.x * along + side.x * swing, fish.at.y + fish.dir.y * along + side.y * swing, cam);
          const c1 = this.toCanvas(fish.at.x + fish.dir.x * (along + 0.01), fish.at.y + fish.dir.y * (along + 0.01), cam);
          const angle = Math.atan2(c1.y - c0.y, c1.x - c0.x);
          const r = Math.max(0.8 * s, (w.width / 2) * px * 0.7 * (1 - 0.55 * u));
          const len = Math.max(r, (w.length / blobs) * px * 0.75);
          ctx.beginPath();
          ctx.ellipse(c0.x, c0.y, len, r, angle, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // From the rod's tip in the fish pose (along the facing the sprite shows), or from the
      // hand while it is still being raised.
      const ahead = facingVector(p.anim.facing);
      const posed = p.anim.state === "fish";
      const [reach, up] = posed ? ROD_TIP : [0.3, 1.1];
      const t0 = this.toCanvas(p.pos.x + ahead.x * reach, p.pos.y + ahead.y * reach, cam);
      const tip = { x: t0.x, y: t0.y - up * PIXELS_PER_METER * SMOKE_UP * s };
      ctx.strokeStyle = "rgba(240, 235, 215, 0.7)";
      ctx.lineWidth = Math.max(1, 0.6 * s);
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + f.x) / 2, Math.max(tip.y, f.y) + 6 * s, f.x, f.y + bob);
      ctx.stroke();
      // Rings on the water: faint while it waits, a ripple with each bounce, rings spreading
      // where it went under, a wake behind it drawn away.
      const ripple = (x: number, y: number, r: number, a: number) => {
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      };
      ripple(f.x, f.y, (stir ? 5 : 4) * s, stir ? 0.45 : 0.3);
      if (c?.phase === "nibble") {
        for (const b of c.bounces) {
          const u = (c.t - b) / 0.6;
          if (u > 0 && u < 1) ripple(f.x, f.y, (4 + 6 * u) * s, 0.5 * (1 - u));
        }
      } else if (c?.phase === "take" && c.how === "sink") {
        for (let k = 0; k < 2; k++) {
          const u = ((c.t + k * 0.35) % 0.7) / 0.7;
          ripple(f.x, f.y, (4 + 9 * u) * s, 0.6 * (1 - u));
        }
      } else if (c?.phase === "take") {
        for (let k = 1; k <= 3; k++) {
          const back = Math.max(0, FLOAT_DRIFT * c.t - k * 0.25);
          const w = this.toCanvas(job.spot.x + c.dir.x * back, job.spot.y + c.dir.y * back, cam);
          ripple(w.x, w.y, (3 + 2 * k) * s, 0.45 / k);
        }
      }
      if (sunk < 1) {
        ctx.globalAlpha = 1 - sunk;
        ctx.fillStyle = "#d8463a";
        ctx.beginPath();
        ctx.arc(f.x, f.y + bob - 1.5 * s, 1.8 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    const label = job.kind === "fish" ? (job.at?.haunts.length ? `Fishing · ${job.at.haunts.filter((x) => x !== "slack" || job.at!.haunts.length === 1).map((x) => SPOT_WORD[x]).join(", ")}` : "Fishing") : job.kind === "chop" ? "Cutting wood" : job.kind === "forage" ? "Gathering"
      : job.kind === "remains" ? "Taking" : job.kind === "arrows" ? "Pulling arrows" : job.skill === "butchery" ? "Butchering" : "Skinning";
    const w = 52 * d;
    const h = 5 * d;
    const x = Math.round(at.x - w / 2);
    const y = Math.round(at.y - p.def.pickBox[1] * s - 14 * d);
    // Fishing has no bar: a bite comes when it comes.
    if (job.kind !== "fish") {
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(x - d, y - d, w + 2 * d, h + 2 * d);
      ctx.fillStyle = "#2a2418";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#e0c070";
      ctx.fillRect(x, y, Math.round((w * Math.min(1, job.t / job.need)) / 1), h);
    }
    ctx.font = `bold ${11 * d}px monospace`;
    ctx.textAlign = "center";
    this.outlinedText(label, at.x, y - 5 * d, "#f3ead0");
  }

  private practise(skill: Parameters<Hero["practise"]>[0], amount: number): void {
    const up = this.hero.practise(skill, amount);
    if (!up) return;
    this.note(up);
    this.syncHero();
  }

  /** XP, coins and loot for a kill, straight into the purse and bag. */
  private onKill(c: Character): void {
    const h = this.hero;
    h.kills++;
    for (const n of this.people.killed(c.def.sheet)) this.note(n);
    this.people.save();
    for (const n of h.gainXp(Math.round(c.def.xp * (1 + (h.charm.xp ?? 0))))) this.note(n);
    const loot = c.def.loot;
    if (loot?.coins) {
      const [lo, hi] = loot.coins;
      const n = Math.round((lo + Math.floor(this.rng() * (hi - lo + 1))) * (1 + (h.charm.gold ?? 0)));
      if (n > 0) {
        h.coins += n;
        this.note({ text: `+${n} copper`, color: "#e0a070" });
        this.party.onCoins(n);
      }
    }
    for (const [id, chance] of loot?.items ?? []) {
      if (this.rng() >= chance) continue;
      if (h.add(id)) {
        this.note({ text: ITEMS[id].name, color: "#ecd27a" });
        this.people.journal.item(id, `Loot: ${c.def.name}`);
        this.party.onLoot(id);
      } else this.note({ text: `No room for ${ITEMS[id].name}`, color: "#ff7a64" });
    }
    // The last foe nearby down: the party has won a fight together.
    if (this.party.members.length && !this.foes().some((f) => this.dist(f, this.player) < 12)) this.party.victory();
    this.syncHero();
  }

  private saveHero(): void {
    const json = JSON.stringify(this.hero);
    if (json === this.heroSaved) return;
    this.heroSaved = json;
    this.hero.save();
  }

  private drawHud(): void {
    const ctx = this.ctx;
    const d = this.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const p = this.player;
    const viewW = this.canvas.width / d;
    const viewH = this.canvas.height / d;

    ctx.fillStyle = "rgba(10,14,20,0.6)";
    ctx.fillRect(12, 12, 228, HUD_H);
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f3ead0";
    ctx.fillText("ODOS", 22, 31);
    ctx.font = "11px monospace";
    ctx.fillStyle = "#cdb98e";
    ctx.fillText(this.mapName, 92, 31);
    ctx.font = "bold 14px monospace";
    ctx.fillStyle = "#3b0d0d";
    ctx.fillRect(22, 40, 208, 12);
    // Poisoned, the bar runs green.
    ctx.fillStyle = p.ailments.poison ? "#5fa83a" : p.hp > 30 ? "#c8423a" : "#ff6040";
    ctx.fillRect(22, 40, Math.round((208 * p.hp) / p.maxHp), 12);
    ctx.font = "11px monospace";
    ctx.fillStyle = "#fff";
    ctx.fillText(`HP ${Math.ceil(p.hp)}/${p.maxHp}`, 26, 50);
    // Magic energy under it.
    const h = this.hero;
    ctx.fillStyle = "#11163a";
    ctx.fillRect(22, 55, 208, 9);
    ctx.fillStyle = "#5f6fe0";
    ctx.fillRect(22, 55, Math.round((208 * h.me) / h.maxMe), 9);
    ctx.font = "9px monospace";
    ctx.fillStyle = "#e4e8ff";
    ctx.fillText(`ME ${Math.floor(h.me)}/${h.maxMe}`, 26, 63);
    // Experience toward the next level, a thin gold bar.
    const need = levelNeed(h.level);
    ctx.fillStyle = "#1c1a10";
    ctx.fillRect(22, 67, 208, 4);
    ctx.fillStyle = "#d4b45a";
    ctx.fillRect(22, 67, Math.round((208 * Math.min(h.xp, need)) / need), 4);
    ctx.font = "11px monospace";
    ctx.fillStyle = "#cdb98e";
    ctx.fillText(`Level ${this.hero.level}  ${p.armed ? "⚔ armed" : p.sneaking ? "sneaking" : ""}`, 22, 84);
    // A charged staff or wand in hand: its charges.
    const charged = h.charged;
    if (charged) {
      const left = h.chargesLeft(h.worn.main!);
      ctx.font = "9px monospace";
      ctx.textAlign = "right";
      ctx.fillStyle = left ? SPELLS[charged.spell].tint : "#8a7a64";
      ctx.fillText(`✦ ${left}/${charged.charges} charges`, 226, 63);
      ctx.textAlign = "left";
      ctx.font = "11px monospace";
    }
    // The time, right-aligned; paler at night.
    const night = darkness(hourOf(this.people.clock)) > 0.5;
    ctx.textAlign = "right";
    ctx.fillStyle = night ? "#9fb0d8" : "#e6cf8e";
    ctx.fillText(clockText(this.people.clock), 230, 84);
    ctx.textAlign = "left";
    // The purse: gold, silver and copper.
    const purse = splitCoins(h.coins);
    let cx = 22;
    for (const [n, colour] of [[purse.gold, "#e6c04a"], [purse.silver, "#c4c8cc"], [purse.copper, "#b8673a"]] as const) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(cx + 5, 96, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f3ead0";
      ctx.font = "bold 11px monospace";
      ctx.fillText(String(n), cx + 14, 100);
      cx += 14 + ctx.measureText(String(n)).width + 12;
    }
    ctx.font = "11px monospace";

    // The party under it: a name and a health bar each, the name coloured by their mood.
    this.party.members.forEach((m, i) => {
      const n = this.memberNpc(m.id);
      const y = 20 + HUD_H + i * 24;
      ctx.fillStyle = "rgba(10,14,20,0.6)";
      ctx.fillRect(12, y, 228, 20);
      ctx.font = "11px monospace";
      ctx.fillStyle = opinionWord(this.party.opinion(m.id)).color;
      ctx.fillText(PEOPLE[m.id]?.name ?? m.id, 20, y + 14);
      ctx.fillStyle = "#3b0d0d";
      ctx.fillRect(92, y + 6, 138, 8);
      if (n) {
        ctx.fillStyle = n.c.alive ? "#a9c77a" : "#5a4a3a";
        ctx.fillRect(92, y + 6, Math.round((138 * Math.max(0, n.c.hp)) / n.c.maxHp), 8);
      }
      if (m.requests.length || m.unpaid) {
        ctx.fillStyle = "#ecd27a";
        ctx.fillText("!", 82, y + 14);
      }
    });

    // Potions in force under the party: a chip each, with the seconds left.
    const boons = VIRTUE_IDS.filter((v) => (h.boons[v]?.left ?? 0) > 0);
    // Then a good meal in force, then what ails the player: a chip each in the ailment's colour.
    const fed = h.fedDef ? 1 : 0;
    const bait = h.bait && h.bait.left > 0 ? 1 : 0;
    p.ailing.forEach((a, k) => {
      const i = boons.length + fed + bait + k;
      const x = 12 + (i % 2) * 116;
      const y = 20 + HUD_H + this.party.members.length * 24 + Math.floor(i / 2) * 22;
      const left = p.ailments[a]!.seconds;
      ctx.fillStyle = "rgba(40,10,10,0.7)";
      ctx.fillRect(x, y, 112, 18);
      ctx.fillStyle = AILMENTS[a].tint;
      ctx.globalAlpha = left < 2 && Math.floor(this.time * 4) % 2 === 0 ? 0.4 : 1;
      ctx.beginPath();
      ctx.arc(x + 8, y + 9, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "10px monospace";
      ctx.fillText(AILMENTS[a].name, x + 16, y + 13);
      ctx.textAlign = "right";
      ctx.fillStyle = "#cdb98e";
      ctx.fillText(`${Math.ceil(left)}s`, x + 108, y + 13);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    });
    // Spells in force on the player (a ward, a quickening): a chip each in the spell's colour.
    h.blessings.forEach((b, k) => {
      const i = boons.length + fed + bait + p.ailing.length + k;
      const x = 12 + (i % 2) * 116;
      const y = 20 + HUD_H + this.party.members.length * 24 + Math.floor(i / 2) * 22;
      const def = SPELLS[b.spell];
      ctx.fillStyle = "rgba(14,10,24,0.65)";
      ctx.fillRect(x, y, 112, 18);
      ctx.fillStyle = def.tint;
      ctx.globalAlpha = b.left < 5 && Math.floor(this.time * 3) % 2 === 0 ? 0.4 : 1;
      ctx.beginPath();
      ctx.arc(x + 8, y + 9, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "10px monospace";
      // The name, cut short to leave room for the seconds.
      const secs = `${Math.ceil(b.left)}s`;
      const room = Math.floor((92 - ctx.measureText(secs).width - 6) / ctx.measureText("M").width);
      ctx.fillText(def.name.length > room ? `${def.name.slice(0, room - 1)}…` : def.name, x + 16, y + 13);
      ctx.textAlign = "right";
      ctx.fillStyle = "#cdb98e";
      ctx.fillText(secs, x + 108, y + 13);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    });
    if (h.fed && fed) {
      const i = boons.length;
      const x = 12 + (i % 2) * 116;
      const y = 20 + HUD_H + this.party.members.length * 24 + Math.floor(i / 2) * 22;
      const left = h.fed.left;
      ctx.fillStyle = "rgba(10,14,20,0.6)";
      ctx.fillRect(x, y, 112, 18);
      ctx.fillStyle = "#e0c070";
      ctx.globalAlpha = left < 10 && Math.floor(this.time * 3) % 2 === 0 ? 0.4 : 1;
      ctx.beginPath();
      ctx.arc(x + 8, y + 9, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "10px monospace";
      ctx.fillText("Well fed", x + 16, y + 13);
      ctx.textAlign = "right";
      ctx.fillStyle = "#cdb98e";
      ctx.fillText(left >= 60 ? `${Math.ceil(left / 60)}m` : `${Math.ceil(left)}s`, x + 108, y + 13);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    }
    if (h.bait && bait) {
      const i = boons.length + fed;
      const x = 12 + (i % 2) * 116;
      const y = 20 + HUD_H + this.party.members.length * 24 + Math.floor(i / 2) * 22;
      const left = h.bait.left;
      ctx.fillStyle = "rgba(10,14,20,0.6)";
      ctx.fillRect(x, y, 112, 18);
      ctx.fillStyle = "#9fc8d8";
      ctx.globalAlpha = left < 5 && Math.floor(this.time * 3) % 2 === 0 ? 0.4 : 1;
      ctx.beginPath();
      ctx.arc(x + 8, y + 9, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "10px monospace";
      ctx.fillText(`Baited +${h.bait.level}`, x + 16, y + 13);
      ctx.textAlign = "right";
      ctx.fillStyle = "#cdb98e";
      ctx.fillText(`${Math.ceil(left)}s`, x + 108, y + 13);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    }
    boons.forEach((v, i) => {
      const x = 12 + (i % 2) * 116;
      const y = 20 + HUD_H + this.party.members.length * 24 + Math.floor(i / 2) * 22;
      const b = h.boons[v]!;
      const fading = b.left < 10 && Math.floor(this.time * 3) % 2 === 0;
      ctx.fillStyle = "rgba(10,14,20,0.6)";
      ctx.fillRect(x, y, 112, 18);
      ctx.fillStyle = VIRTUES[v].tint;
      ctx.globalAlpha = fading ? 0.4 : 1;
      ctx.fillRect(x + 4, y + 5, 8, 8);
      ctx.font = "10px monospace";
      ctx.fillText(VIRTUES[v].short, x + 16, y + 13);
      ctx.textAlign = "right";
      ctx.fillStyle = "#cdb98e";
      ctx.fillText(`${Math.ceil(b.left)}s`, x + 108, y + 13);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    });

    if (this.showHelp) {
      const lines = CONTROLS.map(([keys, action]) => `${keys.padEnd(14)} ${action}`);
      const h = lines.length * 15 + 12;
      const y0 = viewH - h - 12;
      ctx.font = "11px monospace";
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
      ctx.fillStyle = "rgba(10,14,20,0.6)";
      ctx.fillRect(12, y0, w, h);
      ctx.fillStyle = "#e8e0c8";
      lines.forEach((l, i) => ctx.fillText(l, 22, y0 + 18 + i * 15));
    }

    if (!p.alive) {
      ctx.fillStyle = `rgba(30,0,0,${Math.min(0.45, p.deadTime * 0.3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
      if (p.deadTime > 1) {
        ctx.textAlign = "center";
        ctx.font = "bold 28px monospace";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#000";
        ctx.strokeText("You have fallen", viewW / 2, viewH / 2);
        ctx.fillStyle = "#f3ead0";
        ctx.fillText("You have fallen", viewW / 2, viewH / 2);
        ctx.font = "14px monospace";
        ctx.fillText("Press R to rise again", viewW / 2, viewH / 2 + 30);
        const lose = Math.floor(this.hero.coins * DEATH_PURSE_LOSS);
        if (lose) {
          ctx.fillStyle = "#c9b994";
          ctx.fillText(`${coinText(lose)} of your purse will be gone (coin in the bank is safe)`, viewW / 2, viewH / 2 + 52);
        }
      }
    }
  }
}

/** The height of the HUD's box in the top left corner (CSS pixels). */
const HUD_H = 96;

/** How many of each item the bag holds. */
function bagCounts(hero: Hero): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of hero.bag) if (s) out[s.id] = (out[s.id] ?? 0) + s.qty;
  return out;
}

/** A save slot's snapshot, if it holds one. */
function readSlot(slot: number): Snapshot | null {
  try {
    return JSON.parse(localStorage.getItem(SLOT_KEY + slot) ?? "null");
  } catch {
    return null;
  }
}

/** Seconds someone gestures (the talk state) while saying a line. */
function speakTime(text: string): number {
  return Math.min(5, Math.max(1.2, text.length * 0.045));
}

/** A placed chest with an id: it opens, and holds items (see Chests in rpg.ts). */
function isChest(prop: Prop): boolean {
  return !!prop.id && prop.asset.meta.name === "Chest";
}

/** The convex hull of points, in order round it (monotone chain). */
function convexHull(points: [number, number][]): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const q of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return [...half(p), ...half([...p].reverse())];
}

/** A bed: clicked at night, the player sleeps in it until morning. */
function isBed(prop: Prop): boolean {
  return prop.asset.meta.name === "Bed";
}

/** Prop states saved by earlier visits; empty when storage is unavailable. */
function loadSaved(): Record<string, Record<string, string>> {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/** Chance a spell strikes a critical blow. */
const SPELL_CRIT = 0.08;
/** Chance a blow under a potion of rime freezes the foe (dishes.ts). */
const FROST_CHANCE = 1 / 3;

/** A "#rrggbb" colour as [r, g, b]. */
function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** A "#rrggbb" colour at an opacity, for canvas styles. */
function hexA(hex: string, alpha: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}
