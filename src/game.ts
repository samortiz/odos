import { ScaledCache } from "./scaled";
import { AnimalBrain, Brain, CompanionBrain, type NpcBrain, type Pack, type Wild, listens } from "./ai";
import { type SpriteSheet, loadLayer, loadSheet, recolour, recolourWith, variantNames } from "./assets";
import { type DepthLayer, mergeLayers, pixelsOf } from "./layers";
import { Animator } from "./animator";
import { CORPSE_SECS, Character, type World } from "./character";
import { AILMENTS, type Ailment, type AttackDef, DEFS, type DamageKind, type Inflict, RIDER_SHEET, SHEETS, type SheetKey, WEAPONS } from "./defs";
import { Input } from "./input";
import { type Facing, HALF_W, PIXELS_PER_METER, compassDirToWorld, facingFor, facingVector, screenToWorld, worldToScreen, type Vec2 } from "./iso";
import { type Landscape, baseVariants, opaqueAt } from "./landscape";
import { GameMap, mulberry32 } from "./map";
import { type CompiledMap, EDGES, type Edge, buildFields, deckDistance, edgeCoords, fromEdge } from "./mapdata";
import { type Prop, type Slice, chimneyPoints, frontDepth, placeProps, setState, yawOffset } from "./props";
import { RIPPLE, SPARKLE, SPOT_STRIDE, STREAK } from "./paint";
import { Terrain } from "./terrain";
import { Panel } from "./panel";
import { CONTROLS, Menu, type SlotInfo } from "./menu";
import {
  BLOCK_STOPS, CHOP_TIME, coinText, Chests, HOTBAR_SIZE, type Look, DRESS_TIME, FISH_WAIT, LATE_LAND, MEAL_SECS, NIBBLE_LEAVES, NIBBLE_TIME, strikeWindow, Hero, type HeroData, ITEMS, type Note, SAVE_VERSION, type SkillId, type Stack,
  RIDE_SPEED, TREE_LOADS, WOOD, castReach, fishLand, hideChance, meatShare, pickFish, primeChance, timberChance, weaponPractice, workScale, yewChance,
} from "./rpg";
import { Dialogue } from "./dialogue";
import { iconSvg } from "./icons";
import { FORAGE_TIME, PLANTS, type PlantDef, SMALL_REGROW, firstLevel, forageDouble, forageSpoil, partXp, pickPart, plantLoads, plantRegrow } from "./forage";
import { Hotbar } from "./hotbar";
import { SPELLS, type SpellDef, type SpellEffect, type SpellId, cannotCast, spellKind, spellPower } from "./magic";
import { Almanac } from "./almanac";
import { Cooking } from "./cooking";
import { VIRTUES, VIRTUE_IDS } from "./dishes";
import { type Place, areaOf } from "./journal";
import { Shop, ShopWindow } from "./shop";
import { GiftWindow, noteHint } from "./gifts";
import { People, type PersonDef, Talk, opinionWord } from "./talk";
import { QUESTS } from "./quests";
import { questMarks } from "./questmarks";
import { PEOPLE, personFor } from "./people";
import { MAX_PARTY, Party, pickProvision } from "./party";
import { DAY_SECONDS, type Light, Lighting, ambient, bedtime, clockText, darkness, dayOf, hourOf, wakeClock } from "./daytime";
import { type Stop, type WorldIndex, bedOwner, doingAt, keepsDays, placeOf, stopAndPrior, stopNow, stopsOf, wayOut } from "./schedule";

export type { WorldIndex } from "./schedule";

// Chimney smoke: puffs per chimney, seconds a puff lasts, metres it rises and drifts
// downwind (screen right) in that time, and the screen height of one metre of world height
// per metre of sprite scale (the camera looks down at 30 degrees: cos 30).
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
/** How close the player comes to someone to talk, metres between their edges, and how far
 *  apart they may drift before the conversation is broken off. */
const TALK_REACH = 0.9;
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
/** How fast a fish taking the bait draws the float along the water, m/s. */
const FLOAT_DRIFT = 0.9;
const CHOP_REACH = 1.4;
/** Where the rod's tip is in the explorer's fish state: metres ahead of the feet and up. */
const ROD_TIP: [ahead: number, up: number] = [1.15, 2.0];
const DRESS_REACH = 1.0;
/** How close the player comes to a pile on the ground to pick it up, metres; how far from
 *  the player a dropped stack lands; and a pile's icon size, zoom-1 pixels. */
const PICKUP_REACH = 1.2;
const DROP_RANGE: [number, number] = [0.7, 1.4];
const PILE_SIZE = 13;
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
const HORSE_STRIDE = { walk: 1.3, run: 1.821 };
/** Seconds a carcass the player could still butcher or skin lies before it fades. */
const CARCASS_KEEP = 300;
/** Game hours before a wild creature that was killed comes back (on or off its map). */
const RESPAWN_HOURS = 24;
/** Share of its max HP a hurt wild creature mends a game hour while the player is away. */
const WILD_MEND = 0.08;
/** Where changed prop states are kept between visits and sessions. */
const SAVE_KEY = "odos.states";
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

/** A stack dropped on the ground. */
interface Pile {
  id: string;
  qty: number;
  pos: Vec2;
}

/** A trade the player is at, or walking to: fishing at a spot in the water, cutting a tree,
 *  or butchering or skinning a carcass. `t` counts up to `need` seconds. */
type Work = ({ kind: "fish"; spot: Vec2; cast?: Cast } | { kind: "chop"; prop: Prop } | { kind: "dress"; body: Character; skill: "butchery" | "skinning" }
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
  /** A wild creature's spawn slot ("<group>.<index>"), under which People.wild keeps it. */
  slot?: string;
}

/** A wild creature killed on this map, waiting out RESPAWN_HOURS (from `due`) to come back. */
type Unborn = Pick<Npc, "key" | "home" | "variant" | "keep" | "hours" | "den" | "pack"> & { slot: string; due: number };

/** A line spoken over someone's head. */
interface Bark {
  c: Character;
  text: string;
  t: number;
}


const MAPS = `${import.meta.env.BASE_URL}assets/maps/`;

/** The character kinds a map spawns. */
function spawnKinds(data: CompiledMap): SheetKey[] {
  return [...new Set(data.spawns.map((g) => g.kind).filter((k): k is SheetKey => k in DEFS && k !== "explorer"))];
}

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
  private showOverworld = false;
  /** The left button was down when the map closed: ignored until it is released. */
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
  /** The horse under the player (its NPC, off the map while ridden), and one walked toward
   *  to mount. The rider sheet (the explorer seated) loads with the game. */
  private ridden: Npc | null = null;
  private mountTarget: Npc | null = null;
  private riderSheet: SpriteSheet | null = null;
  private riderOutfit = newOutfit();
  /** A prop the player walked toward to use (open a gate), used on reaching it. */
  private pendingUse: Prop | null = null;
  /** Stacks dropped on the ground: they lie until picked up, and are gone once the player
   *  leaves the map. */
  private piles: Pile[] = [];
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
  };
  /** Sheets loading or loaded, by kind: each is fetched once and kept. */
  private sheetLoads = new Map<SheetKey, Promise<SpriteSheet>>();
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
  /** The water the player last cast into, to name a new one. */
  private fishedLast: string | null = null;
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
      get chest() { return game.openChest; },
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
      openAlmanac: () => this.openAlmanac(),
      openCooking: () => this.openCooking(),
      setTrading: (id) => {
        if (id) this.shutChest();
        this.trading = id;
      },
    });
    this.dialogue = new Dialogue((i) => this.answer(i), () => this.openGifts());
    this.shopWindow = new ShopWindow(() => this.closeShop());
    this.giftWindow = new GiftWindow(() => this.closeGifts(), () => this.closeGifts());
    this.almanac = new Almanac({
      get hero() { return game.hero; },
      get people() { return game.people; },
      picture: (kind, variant, person) => this.picture(kind, variant, person),
      plant: (name) => this.plantArt(name),
      inParty: (id) => this.party.has(id),
      get places() { return game.world.places ?? {}; },
      island: () => (this.overworld ? { image: this.overworld, view: this.world.overworld, maps: this.world.maps } : null),
      close: () => this.almanac.hide(),
      hotbarChanged: () => this.saveHero(),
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
      close: () => this.cooking.hide(),
    });
    this.hotbar = new Hotbar({
      get hero() { return game.hero; },
      use: (i) => this.useHotbar(i, false),
      note: (n) => this.note(n),
      changed: () => this.saveHero(),
      get aiming() { return game.aiming?.index ?? null; },
      cooldown: (id) => this.spellWait[id] ?? { left: 0, of: 1 },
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
    } else if (!data.interior) this.kept = null;
    this.map = kept ? kept.map : new GameMap(data, buildFields(data));
    const props = kept ? kept.props : placeProps(this.map, this.landscape, data, this.saved[id] ?? {});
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
    this.piles = [];
    this.pendingPickup = null;
    this.hoveredPile = null;
    this.work = null;
    this.pendingWork = null;
    this.treeLoads.clear();
    this.plantLoads.clear();
    this.carcasses.clear();
    this.trading = null;
    this.endTalk();
    this.talkTarget = null;
    this.cam = { ...this.player.pos };
    // Wait for the ground around the player, plus a margin, before showing the map.
    const cam = worldToScreen(this.cam.x, this.cam.y);
    const w = this.canvas.width / this.scale + 256;
    const h = this.canvas.height / this.scale + 256;
    await this.terrain.ready(cam.x - w / 2, cam.y - h / 2, w, h);
    // The map shows as soon as its ground is ready. Each kind arrives when its sheet has
    // loaded: at once when it is already here (prefetched), otherwise a moment later,
    // fading in.
    // Party members come along; everyone else stays behind.
    for (const n of this.npcs) {
      const m = n.who && this.party.member(n.who.id);
      if (m && n.brain instanceof CompanionBrain) m.hp = n.c.alive ? n.c.hp : 0;
    }
    this.npcs = [];
    this.brains.clear();
    this.namedPacks.clear();
    this.barks = [];
    this.spawnParty(at);
    const load = ++this.loads;
    this.dayPlaced = false;
    const kinds = [...new Set([...spawnKinds(data), ...dayKinds(data.id)])];
    const arrivals = kinds.map((kind) =>
      this.sheet(kind)
        .then(() => {
          if (load !== this.loads) return;
          this.spawnNpcs(data, kind);
          this.placePeople(kind);
        })
        .catch((err) => console.error(`${kind}:`, err)),
    );
    // Neighbours load once this map's own animals are in, so they never compete with them.
    Promise.all(arrivals).then(() => {
      if (load !== this.loads) return;
      this.dayPlaced = true;
      this.prefetchNeighbours(data);
    });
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
      // Clicking an open chest shuts it; otherwise its lid opens and its contents show in the
      // panel for as long as it stays open.
      if (this.openChest?.prop === prop) {
        this.shutChest();
        return;
      }
      this.shutChest();
      this.trading = null;
      this.openChest = { prop, title: prop.asset.meta.name, items: this.chests.get(this.map.data.id, prop.id!) };
      for (const st of this.openChest.items) if (st) this.people.journal.item(st.id);
      setState(this.map, prop, "open");
      if (!this.panel.visible) this.panel.toggle();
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

  /** The map's spawn groups of one kind, each spread around its point. */
  private spawnNpcs(data: CompiledMap, kind: SheetKey): void {
    for (const [gi, g] of data.spawns.entries()) {
      if (g.kind !== kind) continue;
      const key = g.kind as SheetKey;
      // Each animal takes one of its sheet's colour variants at random, unless the spawn
      // names one (variant = "black").
      const names = variantNames(this.sheets[key]!);
      if (g.variant && !names.includes(g.variant)) console.warn(`${data.id}: ${key} has no variant ${g.variant}`);
      const centre = this.map.nearestClear({ x: g.at[0], y: g.at[1] }, 0.5);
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
          if (this.map.isClear(p.x, p.y, 0.5)) {
            home = p;
            break;
          }
        }
        const variant = g.variant && names.includes(g.variant) ? g.variant : names[Math.floor(this.rng() * names.length)];
        // A wild one killed less than a day ago is not back yet; one left hurt is still hurt,
        // less what it has mended since.
        const slot = who ? undefined : `${gi}.${i}`;
        const rec = slot ? this.people.wild[data.id]?.[slot] : undefined;
        if (slot && rec?.dead !== undefined) {
          const due = rec.dead + RESPAWN_HOURS;
          if (this.people.clock < due) {
            this.unborn.push({ key, home, variant, keep: { wander: g.wander, acts: g.acts }, hours, den, pack, slot, due });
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
        npc.slot = slot;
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
    return this.npcs.filter((n) => n.brain instanceof CompanionBrain);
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
    for (const m of this.members) {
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
          if (item.icon === "potion" || item.icon === "mug") this.party.bark(n.who!.id, "drink", { item: item.name });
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
        if (e.kind === "bolt") this.launchBolt(att, att.aimDir, e, charged.power ?? 1, spellKind(charged.spell));
        att.sinceCombat = 0;
        const name = ITEMS[kit.worn.main!].name;
        if (att === this.player && kit.chargesLeft(kit.worn.main!) === 0) this.note({ text: `The ${name} is spent`, color: "#c9b994" });
        return;
      }
      const shot = WEAPONS[kit.weapon].shot;
      if (shot) {
        if (att === this.player) this.practiseWeapon("air");
        this.arrows.push({
          pos: { x: att.pos.x + att.aimDir.x * 0.4, y: att.pos.y + att.aimDir.y * 0.4 },
          dir: { ...att.aimDir }, speed: shot.speed, left: shot.range, from: att, knockback: a.knockback,
          kind: WEAPONS[kit.weapon].kind, inflicts: a.inflicts,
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
        if (Math.hypot(c.pos.x - pos.x, c.pos.y - pos.y) <= c.radius + 0.12) return { end: pos, victim: c };
      }
    }
    return { end: pos, victim: null };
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
  private hit(att: Character, c: Character, a: Pick<AttackDef, "damage" | "knockback" | "kind" | "inflicts" | "heavy" | "pull"> & { magic?: boolean }): void {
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
    const crit = !!attKit && this.rng() < (a.magic ? SPELL_CRIT : attKit.critChance);
    const range = attKit && !a.magic ? attKit.damage : a.damage;
    let dmg = range[0] + Math.floor(this.rng() * (range[1] - range[0] + 1));
    if (crit) dmg = Math.round(dmg * 1.75);
    // What it is proof against, or weak to (defs.ts, resist).
    const kind = a.kind ?? (attKit && !a.magic ? WEAPONS[attKit.weapon].kind : undefined);
    const mult = this.resistOf(c, kind);
    // A shield held to the front (defs.ts, guard): blows from there do a share of their harm.
    const guard = c.def.guard;
    const guarded = !!guard && this.faces(c, att, guard.arc);
    dmg = Math.round(dmg * mult * (guarded ? guard!.mult : 1));
    if (guarded) this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text: "Blocked", color: "#a9c4d8", t: 0, big: false });
    // A potion of embers: the player's blows and arrows burn (and fire has its own resistance).
    let burn = att === this.player && !a.magic ? this.hero.boonPower("fire") : 0;
    burn = Math.round(burn * this.resistOf(c, "fire"));
    dmg += burn;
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
    if (!c.takeHit(dmg, att, a.knockback)) return;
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
    if (a.pull && c.alive) this.pullToward(c, att, a.pull);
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
    if (this.talking && (c === this.player || c === this.talking.npc.c)) this.endTalk();
    if (att === this.player) this.wrongPerson(c);
    if (!c.alive) this.fallen(c, att);
  }

  /** `c` has just died, at `att`'s hand (or of what `att` left in it). */
  private fallen(c: Character, att: Character | null): void {
    const member = c.faction === "player" && c !== this.player ? this.npcOf(c) : undefined;
    if (member) {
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
    return kind ? (c.def.resist?.[kind] ?? 1) : 1;
  }

  /** Leaves an ailment on `c` from a blow of `by`'s. The player learns what a foe can do to
   *  them by suffering it (the almanac). */
  private inflict(c: Character, f: Inflict, by: Character | null): void {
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
        arrow.pos = { x: arrow.pos.x + arrow.dir.x * step, y: arrow.pos.y + arrow.dir.y * step };
        if (!this.map.contains(arrow.pos.x, arrow.pos.y) || this.map.blocksArrow(arrow.pos.x, arrow.pos.y)) return false;
        for (const c of this.characters) {
          if (!this.canHit(arrow.from, c, true)) continue;
          if (Math.hypot(c.pos.x - arrow.pos.x, c.pos.y - arrow.pos.y) > c.radius + 0.12) continue;
          if (arrow.missile && c === this.player) this.people.journal.saw(arrow.from.def.sheet, "throw");
          this.hit(arrow.from, c, { damage: arrow.damage ?? arrow.from.attack.damage, knockback: arrow.knockback, kind: arrow.kind, inflicts: arrow.inflicts });
          return false;
        }
      }
      return arrow.left > 0;
    });
  }

  // ---------------------------------------------------------------- update

  update(dt: number): void {
    this.time += dt;
    this.handleGlobalKeys();
    this.panel.update(dt);
    this.updateHotbar();
    // The menu pauses the game, and so does the almanac.
    if (this.menu.open) {
      this.input.endFrame();
      return;
    }
    if (this.almanac.open) {
      this.almanac.update(this.canvas, dt);
      this.input.endFrame();
      return;
    }
    if (this.cooking.open) {
      this.cooking.update(this.canvas);
      this.input.endFrame();
      return;
    }
    // The map pauses the game: nothing moves, and clicks on it are not move orders. A click
    // on a map in it travels there.
    if (this.showOverworld) {
      for (const click of this.input.clicks) {
        const to = click.button === 0 && !this.transition ? this.overworldPick(click.x, click.y) : null;
        if (!to) continue;
        this.showOverworld = false;
        this.mouseHeld = true;
        this.playerPath = null;
        this.attackTarget = null;
        this.changeMap(to.map, to.at);
        break;
      }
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
      this.pendingWork = null;
      this.mountTarget = null;
    }
    this.wild.hour = hourOf(this.people.clock);
    this.wild.lit = this.wisp > 0;
    this.wildList = this.npcs.filter((n) => !n.who && n.c.alive && !n.c.hidden).map((n) => ({ c: n.c, brain: n.brain }));
    for (const n of this.npcs) n.brain.update(dt, n.brain instanceof Brain ? this.quarry(n.c) : this.player, this.map);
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
    for (const n of this.members) {
      n.kit?.tickCharges(dt);
      n.kit?.tickBoons(dt);
    }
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
    if (p.alive && p.armed && p.sinceCombat > 12 && p.anim.is("guard")) p.toggleWeapon();

    const k = 1 - Math.exp(-8 * dt);
    this.cam.x += (p.pos.x - this.cam.x) * k;
    this.cam.y += (p.pos.y - this.cam.y) * k;
    this.shake = Math.max(0, this.shake - dt);

    this.updateArrows(dt);
    this.updateBolts(dt);
    this.updateBreaths(dt);
    for (const b of this.bursts) b.t += dt;
    this.bursts = this.bursts.filter((b) => b.t < b.life);
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter((f) => f.t < 1.1);
    if (this.marker && (this.marker.t += dt) > 0.6) this.marker = null;
    this.dialogue.update(this.canvas);
    this.shopWindow.update(this.canvas);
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
    // While the almanac is open, L or Esc shuts it and nothing else happens.
    if (this.almanac.open) {
      if (inp.hit("Escape", "KeyL")) this.almanac.hide();
      return;
    }
    // So does the cooking window, with K or Esc.
    if (this.cooking.open) {
      if (inp.hit("Escape", "KeyK")) this.cooking.hide();
      return;
    }
    if (inp.hit("KeyL") && !this.showOverworld && !this.transition) this.openAlmanac();
    if (inp.hit("KeyK") && !this.showOverworld && !this.transition) this.openCooking();
    // Zoom is for the world view; the map does not zoom.
    if (!this.showOverworld) {
      if (inp.wheel) {
        this.zoomIndex = Math.max(0, Math.min(ZOOMS.length - 1, this.zoomIndex - Math.sign(inp.wheel)));
      }
      if (inp.hit("Equal", "NumpadAdd")) this.zoomIndex = Math.min(ZOOMS.length - 1, this.zoomIndex + 1);
      if (inp.hit("Minus", "NumpadSubtract")) this.zoomIndex = Math.max(0, this.zoomIndex - 1);
    }
    if (inp.hit("KeyG")) this.debug = !this.debug;
    if (inp.hit("KeyH")) this.showHelp = !this.showHelp;
    if (inp.hit("KeyI")) this.panel.toggle();
    if (inp.hit("KeyM") && !this.showOverworld && this.map.data.interior) {
      // Indoors (a house, a cave) there is no sky to see the land from: no map.
      this.floaters.push({ pos: { ...this.player.pos }, text: "No map indoors", color: "#e8e0c8", t: 0, big: false });
    } else if (inp.hit("Escape") && !this.showOverworld) {
      // Esc puts away a spell waiting for its target, ends a conversation or closes an open
      // chest first, else opens the menu.
      if (this.aiming) this.aiming = null;
      else if (this.shopWindow.open) this.closeShop();
      else if (this.giftWindow.open) this.closeGifts();
      else if (this.talking) this.endTalk();
      else if (this.openChest) this.shutChest();
      else if (this.trading) this.trading = null;
      else if (!this.transition) this.menu.show();
    } else if (inp.hit("KeyM") || (this.showOverworld && inp.hit("Escape"))) {
      this.showOverworld = !this.showOverworld;
      // A button still held from before must not turn into a move order once play resumes.
      if (!this.showOverworld) this.mouseHeld = inp.mouseDown[0];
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
      if (inp.hit("KeyR") && p.deadTime > 1) this.spawnPlayer();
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
    const job = this.hovered || this.hoveredPile ? null : this.jobAt(inp.mouseX, inp.mouseY);
    this.canvas.style.cursor = (usable && !this.hovered) || talker || this.hoveredPile || (job && typeof job !== "string") ? "pointer" : "";

    // The hotbar's keys (in a conversation, or with a shop or gift window open, the numbers
    // are answers instead).
    if (!this.talking && !this.shopWindow.open && !this.giftWindow.open) {
      for (let i = 0; i < HOTBAR_SIZE; i++) if (inp.hit(`Digit${i + 1}`, `Numpad${i + 1}`)) this.useHotbar(i, true);
    }
    // A spell waiting for its target: a left click casts it there, a right click puts it away.
    // Either way the click does nothing else.
    if (this.aiming && (this.talking || this.shopWindow.open || this.giftWindow.open)) this.aiming = null;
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
        for (let i = 0; i < 9 && !this.shopWindow.open && !this.giftWindow.open; i++) {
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
        const job = target || person?.who || use || pile ? null : this.jobAt(click.x, click.y);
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
        const m = this.mouseToWorld(inp.mouseX, inp.mouseY);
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
        this.playerPath = this.map.lineClear(p.pos, t.pos, p.radius) ? [{ ...t.pos }] : this.map.findPath(p.pos, t.pos, p.radius);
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
    if (!m || !p.alive || this.talking || this.talkTarget || this.shopWindow.open || this.giftWindow.open || this.sleep || this.transition) return;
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
    if (!t) return;
    t.talk.resume();
    this.people.journal.heard(t.talk);
    this.dialogue.show(t.talk);
  }

  /** "Give a gift" in the conversation box: the gift window takes its place. */
  private openGifts(): void {
    const t = this.talking;
    if (!t || t.talk.ended || t.talk.gifted || this.shopWindow.open) return;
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
      this.unborn.push({ key: n.key, home: n.home, variant: n.variant, keep: n.keep, hours: n.hours, den: n.den, pack: n.pack, slot: n.slot, due: rec.dead + RESPAWN_HOURS });
      return false;
    });
    this.unborn = this.unborn.filter((u) => {
      if (this.people.clock < u.due) return true;
      const toPlayer = Math.hypot(u.home.x - this.player.pos.x, u.home.y - this.player.pos.y);
      if (toPlayer < 14) return true; // don't pop in near the player
      delete wild[u.slot];
      const fresh = this.makeNpc(u.key, u.home, u.variant);
      fresh.keep = u.keep;
      fresh.hours = u.hours;
      fresh.den = u.den;
      fresh.pack = u.pack;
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
      if (!c.alive || (c.flying && !c.def.flyer) || c.hidden) continue;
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
    if (this.debug) this.drawDebug(cam);
    this.drawMarker(cam);
    this.drawPiles(cam);

    // Depth sort: things further "down" the screen are in front. Corpses sink
    // a little so the living are drawn over them.
    const chars = this.characters
      .filter((c) => c.alive || c.deadTime < CORPSE_SECS)
      .sort((a, b) => a.pos.x + a.pos.y - (a.alive ? 0 : 1) - (b.pos.x + b.pos.y - (b.alive ? 0 : 1)));

    for (const c of chars) {
      if (this.wadeDepth(c) > 0 || this.asleep(c) || this.seated(c)) continue; // no shadow on water (a ring instead), in bed or seated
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
      if (depth > 0) {
        // Wading: the body stands on the bed below the surface, so it is drawn lower and
        // cut off at the waterline, with a ring of foam around it. A swimmer floats instead:
        // it sinks only to its own float depth, so its paddling legs are under water.
        const under = c.swimming || (c.def.animal?.swims && depth > 0.15) ? c.def.animal!.floatDepth : depth * SINK;
        const sink = Math.round(under * PIXELS_PER_METER) * s;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, this.canvas.width, p.y);
        ctx.clip();
        c.anim.draw(ctx, p.x, p.y + sink, s);
        ctx.restore();
        ctx.filter = "none";
        this.drawWadeRing(c, p);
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
    if (this.showOverworld) this.drawOverworld();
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
    const pulse = moving ? 0.5 + 0.5 * Math.sin(this.time * 9) : 0.5 + 0.2 * Math.sin(this.time * 2);
    const rx = c.radius * HALF_W * s * (1.25 + pulse * 0.25);
    ctx.globalAlpha = 0.55 + pulse * 0.25;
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
      const m = this.mouseToWorld(this.input.mouseX, this.input.mouseY);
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
    this.piles.push({ id: stack.id, qty: stack.qty, pos: pos ?? { ...p } });
    return { text: `Dropped ${stack.qty > 1 ? `${stack.qty} ` : ""}${ITEMS[stack.id].name}` };
  }

  /** Picks up a pile, as much of it as the bag holds. */
  private pickUp(pile: Pile): void {
    if (!this.piles.includes(pile)) return;
    const n = this.hero.add(pile.id, pile.qty);
    if (n) this.note({ text: `${n > 1 ? `${n} ` : ""}${ITEMS[pile.id].name}`, color: "#ecd27a" });
    pile.qty -= n;
    if (pile.qty <= 0) this.piles = this.piles.filter((x) => x !== pile);
    else this.note({ text: "Bag is full", color: "#ff7a64" });
    if (n) this.syncHero();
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
      if (!c.alive || c.hidden) continue;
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
      ctx.lineCap = "round";
      ctx.strokeStyle = "#2a1414";
      ctx.lineWidth = 6 * s;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y - up);
      ctx.lineTo(p1.x, p1.y - up * 0.6);
      ctx.stroke();
      ctx.strokeStyle = "#c86a72";
      ctx.lineWidth = 3.6 * s;
      ctx.stroke();
      ctx.fillStyle = "#d8808a";
      ctx.beginPath();
      ctx.arc(p1.x, p1.y - up * 0.6, 3.6 * s, 0, Math.PI * 2);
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

  /** The hotbar shows over play, not over a conversation, a window, the map or a fall. */
  private updateHotbar(): void {
    const over = this.dialogue.open || this.shopWindow.open || this.giftWindow.open || this.almanac.open || this.cooking.open
      || this.menu.open || this.showOverworld || !!this.sleep || !this.player?.alive;
    if (over) this.aiming = null;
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
      const range = e.kind === "bind" || e.kind === "soothe" ? e.range : 10;
      // Soothing is for animals; anything else (binding) for whoever can be struck.
      const beasts = e.kind === "soothe";
      const fits = (c: Character) => this.canHit(p, c, true) && (!beasts || (!!c.def.animal && !this.npcOf(c)?.who));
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

    switch (e.kind) {
      case "bolt": {
        this.launchBolt(p, this.unit({ x: at!.x - p.pos.x, y: at!.y - p.pos.y }), e, power, spellKind(id));
        p.sinceCombat = 0;
        break;
      }
      case "bind": {
        const v = victim!;
        v.rooted = Math.max(v.rooted, e.seconds);
        this.bursts.push({ pos: { ...v.pos }, radius: v.radius * 1.8, height: 0, color: def.tint, t: 0, life: 0.6, ring: true });
        this.hit(p, v, { damage: scale(e.damage), knockback: 0, magic: true, kind: spellKind(id) });
        p.sinceCombat = 0;
        break;
      }
      case "heal": {
        const before = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + Math.round(e.hp * power));
        this.bursts.push({ pos: { ...p.pos }, radius: 0.9, height: 0.9, color: def.tint, t: 0, life: 0.7 });
        this.note({ text: p.hp > before ? `+${Math.round(p.hp - before)} HP` : "Already at full health", color: "#7fdc6a" });
        break;
      }
      case "light":
        this.wisp = e.seconds * power;
        this.bursts.push({ pos: { ...p.pos }, radius: 0.6, height: 1.9, color: def.tint, t: 0, life: 0.6 });
        break;
      case "blast": {
        this.bursts.push({ pos: { ...p.pos }, radius: e.radius, height: 0, color: def.tint, t: 0, life: 0.45, ring: true });
        this.shake = Math.max(this.shake, 0.25);
        for (const c of [...this.characters]) {
          if (!this.canHit(p, c, true) || this.dist(c, p) > e.radius + c.radius) continue;
          this.hit(p, c, { damage: scale(e.damage), knockback: e.knockback, magic: true, kind: spellKind(id) });
        }
        p.sinceCombat = 0;
        break;
      }
      case "soothe": {
        const v = victim!;
        const brain = this.brains.get(v);
        if (brain instanceof AnimalBrain) brain.soothe(e.seconds * power);
        this.bursts.push({ pos: { ...v.pos }, radius: v.radius * 2, height: 0, color: def.tint, t: 0, life: 0.8, ring: true });
        this.floaters.push({ pos: { ...v.pos }, text: "Soothed", color: def.tint, t: 0, big: false });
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
    });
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
          if (!this.canHit(b.from, c, true)) continue;
          if (Math.hypot(c.pos.x - b.pos.x, c.pos.y - b.pos.y) > c.radius + b.size) continue;
          this.hit(b.from, c, { damage: b.damage, knockback: b.knockback, magic: true, kind: b.kind });
          if (b.hold && c.alive) c.rooted = Math.max(c.rooted, b.hold);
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
  private boltLands(b: Bolt, struck: Character | null): void {
    this.bursts.push({ pos: { ...b.pos }, radius: b.burst ?? b.size * 3, height: ARROW_HEIGHT, color: b.color, t: 0, life: b.burst ? 0.5 : 0.25 });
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
      ctx.strokeStyle = hexA(SPELLS.binding.tint, 0.5 + 0.4 * Math.min(1, c.rooted));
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
      const dir = this.unit({ x: m.x - p.pos.x, y: m.y - p.pos.y });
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
      const e = SPELLS.will_o_wisp.effect;
      const radius = e.kind === "light" ? e.radius : 7;
      lights.push({ x: w.x, y: w.y, radius: radius * m, rgb: [210, 235, 190], strength: 0.95 * Math.min(1, this.wisp / 3) });
    }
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

  /** The overworld (view only): every outdoor map, and where the player is. */
  /** Where the overworld image is drawn: its top-left corner and scale on the canvas. */
  private overworldLayout(): { x0: number; y0: number; fit: number } | null {
    const img = this.overworld;
    if (!img) return null;
    const fit = Math.min((this.canvas.width * 0.9) / img.width, (this.canvas.height * 0.85) / img.height);
    return { x0: (this.canvas.width - img.width * fit) / 2, y0: (this.canvas.height - img.height * fit) / 2, fit };
  }

  /** The outdoor map and point (its own metres) under a cursor on the overworld, or null. */
  private overworldPick(cssX: number, cssY: number): { map: string; name: string; at: Vec2; world: Vec2 } | null {
    const lay = this.overworldLayout();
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

  private drawOverworld(): void {
    const ctx = this.ctx;
    const img = this.overworld;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgba(8, 12, 18, 0.85)";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const lay = this.overworldLayout();
    if (!img || !lay) return;
    const ow = this.world.overworld;
    const { x0, y0, fit } = lay;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, x0, y0, img.width * fit, img.height * fit);
    ctx.imageSmoothingEnabled = false;
    ctx.font = `bold ${13 * this.dpr}px monospace`;
    ctx.textAlign = "center";
    this.outlinedText("Paused  -  click a place to travel there  -  gold flags: where your quests lead  -  M or Esc to return", this.canvas.width / 2, y0 + img.height * fit + 22 * this.dpr, "#f3ead0");
    // Where a click would take you.
    const hover = this.overworldPick(this.input.mouseX, this.input.mouseY);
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
    // The player, at their world position.
    const here = this.world.maps[this.map.data.id];
    if (here) {
      const s = worldToScreen(this.player.pos.x + here.origin[0], this.player.pos.y + here.origin[1]);
      const px = x0 + (s.x / ow.step + ow.originX) * fit;
      const py = y0 + (s.y / ow.step + ow.originY) * fit;
      const pulse = 5 + Math.sin(this.time * 5) * 2;
      ctx.fillStyle = "#ffd75e";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, pulse * this.dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    this.drawQuestMarks(lay);
    // The towns, the great features, the woods and fens, and the waters are named (world.toml
    // [[label]]). A river's name runs along it, just above the water.
    ctx.textAlign = "center";
    for (const l of ow.labels ?? []) {
      const s = worldToScreen(l.at[0], l.at[1]);
      const x = x0 + (s.x / ow.step + ow.originX) * fit;
      const y = y0 + (s.y / ow.step + ow.originY) * fit;
      if (l.kind === "water") {
        ctx.font = `italic ${12 * this.dpr}px serif`;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((l.angle ?? 0) * Math.PI) / 180);
        this.outlinedText(l.name, 0, l.angle ? -4 * this.dpr : 0, "#a8cdea");
        ctx.restore();
        continue;
      }
      const town = l.kind === "town";
      ctx.font = town ? `bold ${15 * this.dpr}px serif` : `italic ${13 * this.dpr}px serif`;
      this.outlinedText(l.name, x, y, town ? "#f3ead0" : "#cfd8c0");
    }
    ctx.font = `${12 * this.dpr}px monospace`;
  }

  /** Where the quests under way want the player next (questmarks.ts): a gold mark at each,
   *  with what is wanted there and the quest's name when the pointer is near. */
  private drawQuestMarks(lay: { x0: number; y0: number; fit: number }): void {
    const ctx = this.ctx;
    const ow = this.world.overworld;
    const origins = Object.fromEntries(Object.entries(this.world.maps).map(([id, m]) => [id, m.origin])) as Record<string, [number, number]>;
    const marks = questMarks(this.people, this.hero, this.world.places ?? {}, origins, (id) => this.party.has(id));
    const d = this.dpr;
    const mx = this.input.mouseX * d;
    const my = this.input.mouseY * d;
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
      near.text.forEach((t, i) => this.outlinedText(t, near!.x, near!.y - 32 * d - (near!.text.length - 1 - i) * 15 * d, "#ffe7a0"));
    }
  }

  private outlinedText(text: string, x: number, y: number, color: string): void {
    const ctx = this.ctx;
    ctx.lineWidth = 3 * this.dpr;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // ------------------------------------------------------------ the almanac

  private openAlmanac(): void {
    if (this.menu.open || this.showOverworld) return;
    this.watch();
    this.almanac.show();
  }

  /** The cooking window (pauses the game, like the almanac). Not in a conversation or a fall. */
  private openCooking(): void {
    if (this.menu.open || this.showOverworld || !this.player?.alive) return;
    if (this.talking) this.endTalk();
    if (this.almanac.open) this.almanac.hide();
    if (this.work) this.stopWork();
    this.watch();
    this.cooking.show();
  }

  /** Where a point is, for the journal. */
  private placeOf(pos: Vec2): Place {
    const interior = !!this.map.data.interior;
    return { map: this.map.data.id, mapName: this.mapName, area: interior ? "" : areaOf(pos.x, pos.y, this.map.size) };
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

  /** Back to the start, with a new character, chests as defined and gates as built. */
  private newGame(): void {
    this.restore(Hero.fresh(), new Chests(), new People(), {}, this.world.start.map, null, null);
    // A new game begins with the first quest, down to Millbrook (People.quests, quests.ts).
    if (this.people.quests.millbrook) this.note({ text: `New quest: ${QUESTS.millbrook.title}`, color: "#ecd27a" });
  }

  /** Replaces the game in progress (and its autosave) and puts the player in a map. */
  private restore(
    hero: Hero, chests: Chests, people: People, states: Snapshot["states"], map: string, pos: Vec2 | null, hp: number | null,
  ): void {
    this.endTalk();
    this.talkTarget = null;
    this.trading = null;
    for (const n of this.npcs) n.slot = undefined;  // the game left behind is not noted in the new one
    this.hero = hero;
    this.chests = chests;
    this.people = people;
    this.people.save();
    this.pictures.clear();
    this.kept = null;  // the game left behind's map is not this one's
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
    const p = this.player;
    if (!p) return;
    p.maxHp = this.hero.maxHp;
    p.hp = Math.min(p.hp, p.maxHp);
    p.sneakScale = this.hero.sneakScale;
    p.veil = this.hero.veil;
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
    const key = `${kind}|${kit.shoots}`;
    if (key === o.weapon) return;
    o.weapon = key;
    const guarding = Object.values(WEAPONS).some((w) => p.anim.state === (w.states.guard ?? "guard"));
    // A charged staff or wand shoots from as far as a bow (how near a clicked target the player
    // walks before loosing).
    const base = kit.charged && kit.shoots ? { ...WEAPONS[kind].attack, range: WEAPONS.bow.attack.range } : WEAPONS[kind].attack;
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
    if (body) {
      const skill = this.dressSkills(body)[0];
      if (!skill) return null;
      return h.hasTool("knife") ? { kind: "dress", body, skill, ...fresh } : "You need a knife";
    }
    // A tree, a shrub or a plant: an axe in hand cuts wood; otherwise gather from it, and if
    // there is nothing to gather, cut it with an axe carried.
    const tree = this.pickTree(cssX, cssY);
    const plant = this.pickPlant(cssX, cssY);
    const prop = plant && (!tree || plant.pos.x + plant.pos.y >= tree.pos.x + tree.pos.y) ? plant : tree;
    if (prop) {
      const chop = (): Work | string | null => {
        if (!WOOD[prop.asset.meta.name] || !h.knows("woodcutting")) return null;
        if (!h.hasTool("axe")) return "You need an axe";
        if ((this.treeLoads.get(prop) ?? TREE_LOADS) <= 0) return "Cut out for now";
        return { kind: "chop", prop, ...fresh };
      };
      const def = PLANTS[prop.asset.meta.name];
      if (!def || (h.weapon === "axe" && WOOD[prop.asset.meta.name] && h.knows("woodcutting"))) return chop();
      const job = this.forageJob(prop, def);
      return typeof job === "object" ? job : (chop() ?? job);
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

  /** A dead creature under the pointer that gives meat or a hide. */
  private pickCarcass(cssX: number, cssY: number): Character | null {
    const mx = cssX * this.dpr;
    const my = cssY * this.dpr;
    const cam = this.camScreen();
    const s = this.scale;
    let best: Character | null = null;
    for (const n of this.npcs) {
      const c = n.c;
      if (c.alive || !c.def.carcass || c.opacity < 0.5) continue;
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
   * A plant under the pointer that can be foraged: a shrub or tree (on its opaque pixels), or a
   * small plant in the ground (near its middle: they are tiny, so a little way round counts too,
   * and the nearest to the pointer wins). The front-most of the two.
   */
  private pickPlant(cssX: number, cssY: number): Prop | null {
    const cam = this.camScreen();
    const sx = (cssX * this.dpr - this.canvas.width / 2) / this.scale + cam.x;
    const sy = (cssY * this.dpr - this.canvas.height / 2) / this.scale + cam.y;
    let large: Prop | null = null;
    for (const prop of this.props) {
      if (!PLANTS[prop.asset.meta.name]) continue;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      if (!opaqueAt(prop.asset, prop.variant, sx - at.x, sy - at.y)) continue;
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

  /** A tree or fallen trunk under the pointer that can be cut for wood. */
  private pickTree(cssX: number, cssY: number): Prop | null {
    const cam = this.camScreen();
    const sx = (cssX * this.dpr - this.canvas.width / 2) / this.scale + cam.x;
    const sy = (cssY * this.dpr - this.canvas.height / 2) / this.scale + cam.y;
    let best: Prop | null = null;
    for (const prop of this.props) {
      if (!WOOD[prop.asset.meta.name]) continue;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      if (!opaqueAt(prop.asset, prop.variant, sx - at.x, sy - at.y)) continue;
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
      if (c.alive || !c.def.carcass) continue;
      let k = this.carcasses.get(c);
      if (!k) this.carcasses.set(c, (k = { done: [], age: 0 }));
      k.age += dt;
      const working = this.work?.kind === "dress" && this.work.body === c;
      if (working || (k.age < CARCASS_KEEP && this.dressSkills(c).length)) c.deadTime = Math.min(c.deadTime, 9);
    }
    for (const c of this.carcasses.keys()) if (c.alive || !this.characters.includes(c)) this.carcasses.delete(c);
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
    return job.kind === "fish" ? job.spot : job.kind === "dress" ? job.body.pos : job.prop.pos;
  }

  private startWork(job: Work): void {
    const p = this.player;
    const h = this.hero;
    const at = this.workAt(job);
    p.face({ x: at.x - p.pos.x, y: at.y - p.pos.y });
    // A weapon is put away for the work, except an axe in hand for a tree.
    if (p.armed && !(job.kind === "chop" && h.weapon === "axe")) p.toggleWeapon();
    if (job.kind === "fish") {
      // Say which water, the first cast in it: what bites depends on it.
      const w = this.map.watersAt(job.spot.x, job.spot.y);
      if (w && w.name !== this.fishedLast) this.note({ text: `Fishing ${w.name}`, color: "#9fc8d8" });
      if (w) this.people.journal.fished(w.name, w.kind, this.placeOf(job.spot));
      this.fishedLast = w?.name ?? null;
      const [lo, hi] = FISH_WAIT;
      job.need = (lo + this.rng() * (hi - lo)) * workScale(h.skill("fishing"), 0.02, 0.35);
      job.cast = { phase: "wait", t: 0, until: job.need, bounces: [], takes: true, how: "sink", dir: { x: 1, y: 0 } };
    } else if (job.kind === "chop") job.need = CHOP_TIME * workScale(h.skill("woodcutting"), 0.02, 0.35);
    else if (job.kind === "forage") job.need = FORAGE_TIME[job.small ? "small" : "large"] * workScale(h.skill("foraging"), 0.02, 0.4);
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
    const pose = job.kind === "fish" ? "fish" : job.kind === "dress" || low ? "kneel" : null;
    if (pose && p.anim.state !== pose && p.anim.accepts(pose)) p.anim.send(pose);
    if (job.kind === "chop") {
      if (!this.props.includes(job.prop)) return this.stopWork();
      // With the axe in hand, swing it at the trunk now and then.
      if (this.hero.weapon === "axe" && (job.swing -= dt) <= 0 && !p.isAttacking) {
        p.tryAttack({ x: job.prop.pos.x - p.pos.x, y: job.prop.pos.y - p.pos.y });
        job.swing = 1.2;
      }
    }
    if (job.kind === "dress" && !this.characters.includes(job.body)) return this.stopWork();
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
    if (c.t < c.until) return;
    const level = this.hero.skill("fishing");
    if (c.phase === "wait") {
      // A fish comes to the bait: a few bounces, some way apart.
      const [lo, hi] = NIBBLE_TIME;
      const until = lo + this.rng() * (hi - lo);
      const bounces: number[] = [];
      for (let at = 0.1 + this.rng() * 0.3; at < until - 0.25; at += 0.35 + this.rng() * 0.6) bounces.push(at);
      const angle = this.rng() * Math.PI * 2;
      Object.assign(c, {
        phase: "nibble", t: 0, until, bounces, takes: this.rng() >= NIBBLE_LEAVES,
        how: this.rng() < 0.6 ? "sink" : "drift", dir: { x: Math.cos(angle), y: Math.sin(angle) },
      });
    } else if (c.phase === "nibble") {
      if (c.takes) Object.assign(c, { phase: "take", t: 0, until: strikeWindow(level) });
      else Object.assign(c, { phase: "wait", t: 0, until: 2 + this.rng() * 4 });  // it swims off
    } else {
      // Not struck in time: it spits the hook, mostly.
      if (this.rng() < LATE_LAND) {
        this.note({ text: "It hooked itself", color: "#9fc8d8" });
        this.recast(job, this.landFish(job.spot));
      } else {
        this.note({ text: "Too slow: it took the bait and was gone", color: "#c9b994" });
        this.practise("fishing", 1);
        this.recast(job, true);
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
      if (this.rng() < fishLand(this.hero.skill("fishing"), quick)) return this.recast(job, this.landFish(job.spot));
      this.note({ text: "It slipped the hook", color: "#c9b994" });
      this.practise("fishing", 1);
    } else if (c.phase === "nibble") {
      this.note({ text: "Struck too soon: it got away", color: "#c9b994" });
    } else if (!at) {
      this.note({ text: "Nothing on the line", color: "#c9b994" });
    }
    if (at && c.phase !== "take") {
      this.player.face({ x: at.x - this.player.pos.x, y: at.y - this.player.pos.y });
      job.spot = at;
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
    if (again && this.work === job) this.startWork({ ...job, cast: undefined });
    else this.stopWork();
  }

  /** Does a click (CSS pixels) strike the line: on fishable water, or close by the float? */
  private strikesLine(job: Work & { kind: "fish" }, cssX: number, cssY: number): boolean {
    const w = this.mouseToWorld(cssX, cssY);
    const f = this.floatAt(job);
    const p = this.player.pos;
    return Math.hypot(w.x - f.x, w.y - f.y) < 2.5 || (this.waterDepth(w) >= FISH_DEPTH && Math.hypot(w.x - p.x, w.y - p.y) <= castReach(this.hero.skill("fishing")));
  }

  /** Where the float is: at the cast, or drawn along by a fish taking the bait. */
  private floatAt(job: Work & { kind: "fish" }): Vec2 {
    const c = job.cast;
    if (!c || c.phase !== "take" || c.how !== "drift") return job.spot;
    const d = FLOAT_DRIFT * c.t;
    return { x: job.spot.x + c.dir.x * d, y: job.spot.y + c.dir.y * d };
  }

  /** A fish on the hook: which fish depends on the water (a lake, a river, the sea...) and its
   *  depth there. False when fishing should stop (bag full). */
  private landFish(spot: Vec2): boolean {
    const level = this.hero.skill("fishing");
    const water = this.map.watersAt(spot.x, spot.y);
    const waters = water?.kind ?? "lake";
    const fish = pickFish(level, this.rng(), waters, this.waterDepth(spot));
    this.practise("fishing", fish.xp);
    this.people.journal.caught(fish.id, water?.name ?? "the water", waters, this.placeOf(spot));
    return this.take(fish.id);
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
      ok = this.take("timber", 1, from);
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
    const label = job.kind === "fish" ? "Fishing" : job.kind === "chop" ? "Cutting wood" : job.kind === "forage" ? "Gathering"
      : job.skill === "butchery" ? "Butchering" : "Skinning";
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
    for (const n of h.gainXp(c.def.xp)) this.note(n);
    const loot = c.def.loot;
    if (loot?.coins) {
      const [lo, hi] = loot.coins;
      const n = lo + Math.floor(this.rng() * (hi - lo + 1));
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
    ctx.fillRect(12, 12, 228, 70);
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
    ctx.font = "11px monospace";
    ctx.fillStyle = "#cdb98e";
    ctx.fillText(`Level ${this.hero.level}  ${p.armed ? "⚔ armed" : p.sneaking ? "sneaking" : ""}`, 22, 77);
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
    ctx.fillText(clockText(this.people.clock), 230, 77);
    ctx.textAlign = "left";

    // The party under it: a name and a health bar each, the name coloured by their mood.
    this.party.members.forEach((m, i) => {
      const n = this.memberNpc(m.id);
      const y = 88 + i * 24;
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
    p.ailing.forEach((a, k) => {
      const i = boons.length + fed + k;
      const x = 12 + (i % 2) * 116;
      const y = 88 + this.party.members.length * 24 + Math.floor(i / 2) * 22;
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
    if (h.fed && fed) {
      const i = boons.length;
      const x = 12 + (i % 2) * 116;
      const y = 88 + this.party.members.length * 24 + Math.floor(i / 2) * 22;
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
    boons.forEach((v, i) => {
      const x = 12 + (i % 2) * 116;
      const y = 88 + this.party.members.length * 24 + Math.floor(i / 2) * 22;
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
      }
    }
  }
}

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
