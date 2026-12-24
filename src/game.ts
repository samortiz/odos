import { schoolPractice } from "./enchanting";
import { ScaledCache } from "./scaled";
import { AnimalBrain, BADLY_HURT, Brain, CompanionBrain, DeepBrain, WorkerBrain, type NpcBrain, type Pack, type Wild, listens } from "./ai";
import {
  type SpriteSheet, loadLayer, loadSheet, loadVariants, recolour, recolourWith,
} from "./assets";
import { type DepthLayer, mergeLayers, pixelsOf } from "./layers";
import { Animator } from "./animator";
import { CORPSE_SECS, Character, STALK, type Surroundings } from "./character";
import { type Ailment, type AttackDef, type DamageKind, FREEZE_CHANCE, type Inflict, REST_AFTER, type Kin, RIDER_SHEET, type SheetKey, ofKin } from "./defs";
import { AILMENTS, ARROW_SPENT, CHAIN_FALLOFF } from "./data/combat";
import { finishWorks, roomAsBuilt, roomFile } from "./company/works";
import { covers, floorBox, markFurniture, settleSpots, spotsWith, standAt } from "./furnish";
import { BUILDINGS } from "./data/company";
import { DEFS, SHEETS } from "./data/creatures";
import { WEAPONS } from "./data/weapons";
import { type Edge as WeaponEdge, charmLines } from "./gear";
import { Input } from "./input";
import {
  HALF_W, PIXELS_PER_METER, compassDirToWorld, facingVector, screenToWorld, worldToScreen, type Vec2,
} from "./iso";
import { type Landscape, assetOf, baseVariants, inOpaqueBox, opaqueAt, pictureOf } from "./landscape";
import { GameMap, mulberry32 } from "./map";
import { type CompiledMap, type Door, EDGES, type Fields, RES, deckDistance } from "./mapdata";
import { DroppedBuild, MapBuilder } from "./mapbuild";
import {
  type Prop, type Slice, chimneyPoints, frontDepth, lift, newProp, placeProps, setDown, setState, yawOffset, yawsOf, propDepth,
} from "./props";
import { SPARKLE, SPOT_STRIDE, STREAK, WAVE } from "./paint";
import { type ChunkedGround, Terrain, WorldTerrain } from "./terrain";
import { BUILT_RADIUS, LIVE_RADIUS, PLACED_RADIUS, Region, World } from "./world";
import { Panel } from "./panel";
import { draughtText } from "./itemtext";
import { drawGround, GiveWindow, makeCompany } from "./debug";
import { CONTROLS, Menu, type SlotInfo } from "./menu";
import { version } from "../package.json";
import {
  BLOCK_STOPS, BLOCK_STOPS_HEAVY, CRIT_HARM, CAPE_LAYER, coinText, levelNeed, splitCoins, Chests, HOTBAR_SIZE, SKILLS, type SkillId, type Pile, type Look, MEAL_SECS, Hero, type HeroData, ITEMS, counted, type Note, SAVE_VERSION, type Stack, RIDE_SPEED, pickFish, sortOf, weaponPractice,
} from "./rpg";
import { Dialogue } from "./dialogue";
import { iconSvg } from "./icons";
import { PLANTS } from "./data/plants";
import { ROCKS, ROCK_SHAPES } from "./data/rocks";
import { rockAsset } from "./rocks";
import { Hotbar } from "./hotbar";
import { SPELL_CRIT, type SpellDef, type SpellEffect, type SpellId, cannotCast, spellHarm, spellKind, spellPower } from "./magic";
import { SPELLS } from "./data/spells";
import { INNS, STAYS } from "./data/hirelings";
import { likingPays } from "./friendship";
import { chooseCast, fightsByMagic, harmsFromAfar, takeArms } from "./membermagic";
import { Almanac, type AlmanacTab } from "./almanac";
import { BOOK_TABS, Book, type BookTab } from "./book";
import { MessagePage, keepMessage } from "./messages";
import { Cooking } from "./cooking";
import { type Place, areaOf } from "./journal";
import { Shop, ShopWindow } from "./shop";
import { AUTOSAVE, SLOTS, autosaved, readRecords, slotKey, slotNoteKey, writeRecords } from "./storage";
import { GiftWindow, giftsLeft, noteHint } from "./gifts";
import { People, type PersonDef, Talk, opinionWord, upperFirst } from "./talk";
import { DESK, isBunk } from "./company/company";
import { Desk } from "./company/desk";
import { type Said, Workshop } from "./workshop";
import { employeesFrom } from "./company/days";
import { tendNotices } from "./company/notices";
import { Ledger, innName } from "./company/ledger";
import { Live } from "./company/live";
import { Routes } from "./company/routes";
import { Staff } from "./company/staff";
import { lostTo, worldPoint } from "./questmarks";
import { PEOPLE, folk, kith, personOf } from "./people";
import { backToInn, holder, tendVisitors } from "./visitors";
import { type StrangerWish, makeStranger, strangersFrom } from "./strangers";
import { MAX_PARTY, Party, pickProvision } from "./party";
import {
  DAY_SECONDS, type Light, Lighting, ambient, bedtime, clockText, darkness, dateText, hourOf, hoursText, hudClockText, type Rgb, wakeClock,
} from "./daytime";
import { revealAll } from "./reveal";
import { type Stop, type WorldIndex, bedOwner, doingAt, keepsDays, outdoorMap, placeOf, stopNow, visitorsBed } from "./schedule";

import type { Figure } from "./kitsheet";
import { Living, bodyOf, coloursOf } from "./living";
import { Trades, type Work } from "./trades";
import { Uproar } from "./uproar";
import { TOWN_WRATH } from "./data/uproar";
import { IslandMap } from "./islandmap";
import { Ask } from "./ask";
import { SewerRun } from "./sewerrun";
import { Swarms } from "./swarms";
import { Rings } from "./rings";
import { SEWERS } from "./data/sewers";
import { placeId, sewerOf } from "./sewers";

export type { WorldIndex } from "./schedule";

// Chimney smoke: puffs per chimney, seconds a puff lasts, metres it rises and drifts
// downwind (screen right) in that time, and the screen height of one metre of world height
// per metre of sprite scale (the camera looks down at 30 degrees: cos 30).
/** How near (m) a plant that can be foraged must come to be known (the almanac's Plants). */
const PLANT_KNOW = 7;

const SMOKE_PUFFS = 16;
const SMOKE_LIFE = 5.5;
const SMOKE_RISE = 3.6;
const SMOKE_WIND = 1.4;
export const SMOKE_UP = Math.cos(Math.PI / 6);

/** Props with a fire burning in them, which light the dark, by what they are (the furniture
 *  kind, or else the prop's name): how far in front of the prop's middle the fire is, how high
 *  (m), and the share of a hearth's light it gives. One that is `worked` burns only while a smith works
 *  at it (the player's own, while something is in it), and is banked (its "banked" state: embers) the rest of the time (tendFires). */
const FIRES: Record<string, { out: number; height: number; glow?: number; worked?: boolean }> = {
  hearth: { out: 0, height: 0.5 },
  candles: { out: 0, height: 1.35, glow: 0.5 },
  "Smith's Furnace": { out: 0.6, height: 1, worked: true },
  "House Furnace": { out: 0.3, height: 0.9, worked: true },
};
const fireOf = (prop: Prop) => FIRES[prop.asset.meta.furniture ?? prop.asset.meta.name];
const LIT = "lit";
const BANKED = "banked";
/** A fire is worked by anyone whose day has them at work (acts) this near it (m); and how much
 *  of its light and smoke a banked one keeps. */
const FIRE_REACH = 4;
const BANKED_GLOW = 0.4;
const BANKED_SMOKE = 0.3;

const ZOOMS = [0.75, 1, 1.5, 2];
/** Seconds to fade out (and in again) when changing maps. */
const FADE = 0.35;
/** How far past the edge of their map the player walks into the neighbour there, metres. */
const CROSS_MARGIN = 0.5;
/** Seconds between the streamer's looks at which regions to build, place and drop. */
const STREAM_EVERY = 0.25;
/** Milliseconds a frame spent placing a streamed region, and props placed in one step. */
const PLACE_BUDGET_MS = 4;
/** Decoded bytes of character sheets kept before those of kinds not about are let go, and how
 *  long one must have gone unasked for (milliseconds). */
const SHEETS_KEPT = 600e6;
const SHEET_IDLE_MS = 60_000;
const PLACE_BATCH = 1500;
/** Opacity of a prop with a character behind it. */
const FADED = 0.45;
/** Half a character sprite's width, in screen columns (one column per metre of x - y). */
const CHARACTER_HALF_WIDTH = 0.6;
/** The widest character frame of any sheet, in zoom-1 pixels: one standing farther than this
 *  off the canvas is not drawn. */
const CHARACTER_FRAME_MAX = 512;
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
/** The light the player carries down the sewers: how far it reaches, metres. */
const LANTERN = 6.5;
/** How far outside its picture a creature in the air can still be clicked, sprite pixels: it is
 *  small, and moves. */
const FLYING_PICK = 18;
/** The share of the purse lost with a death (whoever found the body helped themselves). */
const DEATH_PURSE_LOSS = 0.25;
/** How far a creature-aimed spell reaches when its effect gives no range, metres. */
const SPELL_REACH = 10;
/** How close the player comes to someone to talk, metres between their edges (far enough to
 *  talk across a shop's counter), and how far apart they may drift before the conversation is
 *  broken off. */
const TALK_REACH = 2.4;
const TALK_LEAVE = 5;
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
/** How far over a desk its name is written, in sprite pixels. */
const DESK_TALL = 46;
/** Water glints and ripples this close to a bridge or dock, metres, are not drawn (they would
 *  show on the deck, or drift onto it). */
const DECK_SPOT_MARGIN = 0.6;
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
/** Game hours things set down on an outdoor map lie there before someone takes them (indoors
 *  they stay). */
const PILE_HOURS = 72;
/** How near the player sets a thing down, metres from where it goes (further off, they walk
 *  there first). */
const PLACE_REACH = 1.6;
/** How far from the pointer something being set down may go to fit (metres). */
const PLACE_NUDGE = 0.45;
/** How finely a room's floor is gone over to see what can be got to, and how close things may stand (metres). */
const FLOOR_STEP = 0.2;
const PLACE_SLACK = 0.05;
/** How far the pictures of things on a wall may run into each other (metres). */
const WALL_SLACK = 0.25;
/** The landscape state a foraged shrub, tree or log shows while picked over. */
export const PICKED = "picked";
/** How close the player comes to a horse to get up on it, metres between their edges. */
const MOUNT_REACH = 0.8;
/** The kinds of horse that carry a saddle (the others are farm or pack beasts). */
export const SADDLED: SheetKey[] = ["riding_horse"];
/** The speed the riding horse's walk legs are drawn for at its normal rate, m/s (its sheet's
 *  own walk speed reads low), and its gallop's (the sheet's run speed). */
const HORSE_STRIDE = { walk: 1.3, run: 3.901 };
const HOME_NEAR = 12;
/** Water at least this deep (metres) is a pool a lurker can lie in, and how far from its
 *  spawn point it looks for one (game.ts, poolNear). */
export const POOL_DEPTH = 0.12;
const POOL_REACH = 16;
/** How far a wading body sinks below the waterline, as a share of the water's depth. */
const SINK = 0.8;
/** Points up the player's body, in sprite pixels above the feet, tested for being hidden. */
const BODY_POINTS = [12, 40, 70];

/** What the menu lists of a save slot. */
interface SlotNote {
  version: number;
  savedAt: number;
  name: string;
  summary: string;
}

/** A save slot: everything needed to carry on from where it was saved. */
interface Snapshot {
  version: number;
  savedAt: number;
  /** The name the player gave it (absent in saves from before names). */
  name?: string;
  map: string;
  mapName: string;
  /** World metres (an interior's own, as an interior stands at (0, 0)). */
  pos: Vec2;
  hp: number;
  hero: HeroData;
  chests: ReturnType<Chests["toJSON"]>;
  /** Prop states changed (gates), by map and prop id. */
  states: Record<string, Record<string, string>>;
  /** What people remember (absent in saves from before conversation). */
  people?: ReturnType<People["toJSON"]>;
}

/** Where the game in progress was last (AUTOSAVE.where): map and world metres. */
interface Where {
  version: number;
  map: string;
  /** World metres (an interior's own). */
  pos: Vec2;
}

/** Seconds between saves of the character sheet while it changes. */
const HERO_SAVE_EVERY = 2;
/** Recoloured explorer sheets kept for recent outfits (each is a full-size canvas): enough
 *  for the player and a full party, and a change or two. */
const LOOK_CACHE = 4 + MAX_PARTY;
/** Gear layers kept ready to merge, recoloured, with their pixels (some 10 MB each): what a
 *  full party wears. An outfit already merged needs none of them. */
const LAYER_CACHE = 8 * (1 + MAX_PARTY);
/** How near a member must be to hand things over, metres; further than TRADE_LEAVE the open
 *  kit closes. A member further than LOST from the player catches up at once. */
const TRADE_REACH = 6;
const TRADE_LEAVE = 8;
const LOST = 28;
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
const BLANKET_WOOLS: [number, number, number][] = [[150, 58, 44], [62, 84, 128], [168, 142, 104], [86, 104, 64], [120, 70, 96]];
const LINEN: [number, number, number] = [226, 218, 196];
/** What someone woken mumbles, when they have nothing of their own to say. */
const MUMBLES = ["Mmph... go 'way...", "Zzz... wha'? ...No.", "Is it morning? It's not morning.", "Zzz..."];
/** Seconds of play between autosaves of the clock. */
const CLOCK_SAVE_EVERY = 10;



export type Fish = ReturnType<typeof pickFish>;


/** What a character is drawn in and fights with, as last set (dress). */
interface Outfit {
  look: string;
  layers: string;
  /** The weapon kind armed, and whether it shoots (a charged item does while it has charges). */
  weapon: string;
  /** Their own clothes, whatever the kit has on (CompanionDef.plain): the sheet they are drawn from, which
   *  shows only what it has layers for. */
  own?: SpriteSheet;
}
export const newOutfit = (own?: SpriteSheet): Outfit => ({ look: "", layers: "", weapon: "", ...(own ? { own } : {}) });

interface Floater {
  pos: Vec2;
  text: string;
  color: string;
  t: number;
  big: boolean;
}

/** What an arrow and a bolt in flight have in common besides where they go. */
interface Flight {
  /** Metres above the ground it is drawn at, and how much that rises a metre flown: level at
   *  shoulder height, or up at a mark in the air. */
  height: number;
  climb: number;
  /** Whom the player aimed it at. A bird on the wing is struck only by what is aimed at it. */
  mark: Character | null;
}

/** An arrow in flight. */
interface Arrow extends Flight {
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
  /** What the arrow adds to its bow's harm, and the bow it left, by its Equip square (Hero.drawn): someone
   *  hired may have another weapon in hand when it strikes. */
  plus?: number;
  drawn?: number | null;
  /** Drawn as a boulder rather than an arrow. */
  missile?: "boulder";
  /** The player's arrow (its item id): it may be found again where it falls, or pulled from
   *  what it struck. */
  ammo?: string;
}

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

/** One of a creature's long tentacles, flung out (AttackDef.tentacles): `out` until it strikes
 *  somebody or is at full stretch, `hold` while it has them, `back` as it is drawn in. */
interface Tentacle {
  from: Character;
  attack: AttackDef;
  phase: "out" | "hold" | "back";
  /** The way it points, and how far its tip is from the creature's middle, metres. */
  dir: Vec2;
  len: number;
  /** Whom it holds, where it is dragging them (null once there), and for how long it has. */
  held: Character | null;
  goal: Vec2 | null;
  t: number;
  /** The creature's HP when it took hold, and the blunt blows the tentacle has taken since. */
  hp: number;
  battered: number;
  /** Sets each writhing in its own time. */
  seed: number;
}

/** How fast a tentacle drags whoever it has, m/s; the depth of water it drags them to; and how near
 *  a blow must pass to one to strike it. */
const DRAG_SPEED = 8;
const DRAG_DEPTH = 0.35;
const TENTACLE_THICK = 0.45;
/** How fast one of the deep, dead, washes in toward the shallows, m/s, and how deep it grounds. */
const WASH_SPEED = 1.2;
const WASH_DEPTH = 0.4;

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

/** How near a member must be to lend the player their skill at a trade, metres. */
const HELP_REACH = 10;
/** Seconds after the player last hurt a foe that the party still takes it for the one they are fighting. */
const FOCUS_SECS = 6;

/** A spell's bolt in flight (Magic Missile, Firebolt). */
interface Bolt extends Flight {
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
  /** Lightning: leaps on to so many more foes near the one struck; `steady`, at full strength. */
  chain?: number;
  steady?: boolean;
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

/** Arrows fly this high above the ground (but up at a mark in the air), metres, and are drawn
 *  this long. */
const ARROW_HEIGHT = 1.3;
const ARROW_LENGTH = 0.75;

export interface Npc {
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
  /** Called up by a spell (a summoned hound) or won over by one (Beast Friend): seconds left
   *  at the player's side, and for a befriended animal its own brain and side to go back to. */
  summoned?: { left: number; was?: { brain: NpcBrain; faction: Character["faction"] } };
  /** Seconds until a member may eat or drink again. */
  eat?: number;
  /** Seconds before a member can cast each of their spells again. */
  spellWait?: Partial<Record<SpellId, number>>;
  /** Seconds left before someone who has left the party, or a visitor moving on, is gone from this map. */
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
  /** The map it belongs to, and is about while that map is live: a creature's home (where it
   *  was spawned; its slot is that map's), wherever it goes; for someone with a day, the map
   *  they are in now (keepDays). The party goes where the player goes (travels). */
  region?: string;
  /** A riding horse: its home spawn ("<map>/<slot>", its People.horses key), and the point
   *  of that spawn on its home map. */
  horse?: string;
  stable?: Vec2;
}

/** A line spoken over someone's head. */
interface Bark {
  c: Character;
  text: string;
  t: number;
}


const MAPS = `${import.meta.env.BASE_URL}assets/maps/`;

/** The character kinds a map spawns. */
export function spawnKinds(data: CompiledMap): SheetKey[] {
  const ambush = [...(data.ambushes ?? []).flatMap((a) => [a.sentry, ...a.foes.map((f) => f.kind)]), ...(data.swarms ?? []).flatMap((s) => s.foes.map((f) => f.kind))];
  return [...new Set([...data.spawns.map((g) => g.kind), ...ambush].filter((k): k is SheetKey => k in DEFS && k !== "explorer"))];
}


export class Game implements Surroundings {
  /** The living world (living.ts): which maps are live and what moves in them. */
  readonly living = new Living(this);
  /** The sewers under Aldermouth: the run the player is on (sewerrun.ts), and the box its questions are put in. */
  readonly sewers = new SewerRun(this);
  /** Creatures that come out of the dark when the player sets them off (swarms.ts). */
  readonly swarms = new Swarms(this);
  /** The rock rings, and going between them by waystone (rings.ts). */
  readonly rings = new Rings(this);
  readonly ask = new Ask();
  /** A town up in arms against the player (uproar.ts). */
  readonly uproar = new Uproar(this);
  /** The company's people at work, where they can be seen (company/live.ts). */
  readonly live = new Live(this);
  /** The player's work (trades.ts): foraging, wood, butchery and skinning, fishing. */
  readonly trades = new Trades(this);
  /** The book's map of the island (islandmap.ts), and travel from it. */
  readonly islandMap = new IslandMap(this);
  /** A wand of travel the player used (its item id): the map is open to go somewhere by it. In
   *  development the map travels without one. */
  travelWand: string | null = null;
  /** Development only (F8): the window that gives any item or coin (debug.ts). */
  private giveWindow: GiveWindow | null = null;

  /** The ground drawn: the world's outdoors, an interior's own indoors. */
  terrain!: ChunkedGround;
  /** The world's ground outdoors, over every placed region. */
  private worldTerrain: WorldTerrain | null = null;
  /** Seconds until the streamer looks again, and the map it is placing now. */
  private streamTimer = 0;
  private streaming: string | null = null;
  /** The region being placed a few milliseconds a frame (placeSteps), if any. */
  private placingSteps: Generator<void, void> | null = null;
  /** Counts resets of the world (a new game, a game loaded), so a region built for the game
   *  before is not placed in this one. */
  private worldGen = 0;
  /** The regions placed are another game's: let go of at the next map load. */
  private worldStale = false;
  readonly input: Input;
  private mapName = "";
  /** Changing maps: fading out, loading, then fading in. */
  transition: { t: number; phase: "out" | "loading" | "in"; fade: number } | null = null;
  /** The book (book.ts): the map, almanac, bag, quests, party and cooking, one tab at a time. */
  book!: Book;
  /** Where the player stepped indoors from the island (world metres), to mark them on the map
   *  while they are inside; null out of doors. */
  outside: Vec2 | null = null;
  /** The left button was down when the book closed: ignored until it is released. */
  mouseHeld = false;
  /** Set on arriving in a map; cleared once the player is away from every door, so arriving
   *  on a door does not walk straight back out. */
  private doorLock = true;
  /** The player's arrows stuck in creatures (alive or dead), by item id: pulled from the body. */
  stuck = new Map<Character, Record<string, number>>();
  /** Seconds since "No arrows" was last said, so holding the button doesn't repeat it. */
  private noArrowsSaid = 9;
  /** Bodies whose `remains` have been taken. */
  picked = new WeakSet<Character>();
  /** What a creature the player's side killed carries (rolled at the kill): it stays on the
   *  body until the player clicks it to take it (trades.ts, the "loot" work), and is lost if
   *  the body fades or its map is left first. */
  loot = new Map<Character, { coins: number; items: string[] }>();
  /** The horse under the player (its NPC, off the map while ridden), and one walked toward
   *  to mount. The rider sheet (the explorer seated) loads with the game. */
  ridden: Npc | null = null;
  private mountTarget: Npc | null = null;
  private riderSheet: SpriteSheet | null = null;
  private riderOutfit = newOutfit();
  /** A prop the player walked toward to use (open a gate), used on reaching it. */
  private pendingUse: Prop | null = null;
  /** Stacks set down on the ground, the player's map's (Chests.pilesOn, saved): they lie
   *  until picked up, outdoors for PILE_HOURS. Those of every placed map: placedPiles. */
  private get piles(): Pile[] {
    return this.chests.pilesOn(this.region.data.id);
  }

  /** Something being set down where the player chooses: a stack from the bag ("Set it down" in
   *  the bag's menu), or a chest or fixture of their own being moved (its blockers lifted meanwhile), or a fixture
   *  being set up out of the bag (`item`: it stands nowhere yet). A left
   *  click sets it down, walking there first if it is out of reach (`pendingPlace`); a right
   *  click or Esc puts it back. */
  private placing: { kind: "item"; index: number; id: string } | { kind: "prop"; prop: Prop; yaw: number; name: string; item?: string; how?: string } | null = null;
  private pendingPlace: Vec2 | null = null;
  /** Moving the furniture of a building of the player's: a click picks a piece up. The one under the pointer. */
  private furnishing = false;
  private hoveredPiece: Prop | null = null;
  /** A pile walked toward, picked up on arrival; the one under the pointer. */
  private pendingPickup: Pile | null = null;
  private hoveredPile: Pile | null = null;
  /** The player's own desk, or something they have set up, under the pointer: named as a pile is. */
  private hoveredDesk: Prop | null = null;
  /** The rock under the pointer: named. */
  private hoveredRock: Prop | null = null;
  /** Item icons drawn on the canvas (SVG as images), by item id. */
  private iconImages = new Map<string, HTMLImageElement>();
  /** The light map multiplied over the world at dusk, night and dawn (daytime.ts). */
  private readonly lighting = new Lighting();
  /** Where a placed region's building doors light up at night (litDoorsOf), worked out once. */
  private litDoors = new WeakMap<Region, { x: number; y: number; door: Door }[]>();
  /** Asleep in a bed: seconds since lying down; the clock jumps to morning in the dark. */
  private sleep: { t: number; woke: boolean } | null = null;
  /** Blankets drawn for beds, made once each (see blanket). */
  private blankets = new Map<Prop, { canvas: HTMLCanvasElement; ox: number; oy: number }>();
  private clockSaveTimer = CLOCK_SAVE_EVERY;
  /** Prop states changed by the player: map id -> prop id -> state. */
  private saved: Record<string, Record<string, string>> = autosaved(AUTOSAVE.states) ?? {};
  get propStates(): Record<string, Record<string, string>> {
    return this.saved;
  }
  player!: Character;
  /** Everyone about (the live state's: Living.state). */
  get npcs(): Npc[] {
    return this.living.state.npcs;
  }
  set npcs(list: Npc[]) {
    this.living.state.npcs = list;
  }
  brains = new Map<Character, NpcBrain>();
  /** What brains see of the wild: the hour and the creatures about (ai.ts, Wild). */
  private wildList: { c: Character; brain: NpcBrain }[] = [];
  readonly wild: Wild = {
    hour: 12,
    creatures: () => this.wildList,
    side: () => [this.player, ...this.npcs.filter((n) => n.c.faction === "player").map((n) => n.c)],
    dens: () => this.living.denSpots,
  };
  /** When each kind's sheet was last wanted, for trimSheets. */
  private sheetUsed = new Map<SheetKey, number>();
  /** Sheets loading or loaded, by kind, until let go (trimSheets). */
  private sheetLoads = new Map<SheetKey, Promise<SpriteSheet>>();
  /** Colour variants being made, or made (variants), by "kind/variant". */
  private variantLoads = new Map<string, Promise<void>>();
  /** Those that are ready. */
  private variantsIn = new Set<string>();
  /** Recoloured copies of sheets, by "kind/variant", made when first needed. */
  private variantSheets = new Map<string, SpriteSheet>();
  /** Compiled maps loading or loaded, as text: parsed afresh (in a worker) on each visit. */
  private mapLoads = new Map<string, Promise<string>>();
  /** What the world's index says of the rooms for sale as they are bought (roomsChanged). */
  private readonly smallRooms: Record<string, WorldIndex["places"][string]> = {};
  /** Maps parsed and their fields built in workers, the next ones built ahead (mapbuild.ts). */
  private readonly builder: MapBuilder;
  /** Counts map loads, so a sheet that arrives after the player has left spawns nothing. */
  loads = 0;
  rng = mulberry32(1234);

  private zoomIndex = ZOOMS.length - 1;
  /** Sprites resampled for the current zoom when zoomed out. */
  private readonly scaled = new ScaledCache();
  private cam: Vec2 = { x: 0, y: 0 };
  /** How far the camera is behind the player as drawn, in whole canvas pixels (camScreen). */
  private readonly camLag: Vec2 = { x: 0, y: 0 };
  private shake = 0;
  private hitStop = 0;
  time = 0;
  floaters: Floater[] = [];
  private arrows: Arrow[] = [];
  private bolts: Bolt[] = [];
  private breaths: Breath[] = [];
  private tentacles: Tentacle[] = [];
  private flames: Flame[] = [];
  private scorches: Scorch[] = [];
  private bursts: Burst[] = [];
  /** A spell from a hotbar click (or the book) held ready: each left click casts it at
   *  what is clicked, until it is put away. `index` is its hotbar square, if it came from one. */
  /** Development only: the patches of ground are shown (F2). */
  private showGround = false;
  private aiming: { spell: SpellId; index: number | null; item?: string } | null = null;
  /** Seconds before each spell can be cast again, and the wait each began with. */
  private spellWait: Partial<Record<SpellId, { left: number; of: number }>> = {};
  /** Seconds a Will-o'-Wisp has left to follow the player. */
  private wisp = 0;
  /** How far the light at the player's shoulder reaches (the spell that called it). */
  private wispRadius = 7;
  /** What the player is drawn in and fights with. */
  private playerOutfit = newOutfit();
  barks: Bark[] = [];
  private marker: { pos: Vec2; t: number } | null = null;

  // Player click-to-move / click-to-attack state.
  playerPath: Vec2[] | null = null;
  /** The current walk has already been re-planned once after sticking. */
  private stuckRetried = false;
  private attackTarget: Character | null = null;
  /** Whom the player's own blows, arrows or spells last hurt, and when (`time`). */
  private struck: { c: Character; at: number } | null = null;
  /** A right click's button is still held: keep swinging (or shooting) toward the pointer. */
  private rightHeld = false;
  /** The attack target's click has had its blow (one click, one blow, unless held). */
  private blowTaken = false;
  private repath = 0;
  private holdMoveTimer = 0;
  private hovered: Character | null = null;
  /** Whom the player's latest blow or shot was aimed at, if anyone: a shot at one in the air
   *  leads it as it is loosed (aimShot). */
  private mark: Character | null = null;
  /** Someone the player is walking up to, to talk to; and the conversation once there. */
  talkTarget: Npc | null = null;
  /** The conversation going on. `from`: they started it, at that node; `held`: keys or the
   *  mouse were already held when it began, so they don't end it until let go. */
  talking: { npc: Npc; talk: Talk; from?: string; held?: boolean } | null = null;
  /** What everyone remembers of the player (talk.ts), saved with the game. */
  people = People.load();
  private dialogue!: Dialogue;
  private shopWindow!: ShopWindow;
  /** Water spots hidden under bridges and docks, per terrain chunk (spotsUnderDecks). */
  private deckSpots = new WeakMap<Float32Array, Uint8Array>();
  private giftWindow!: GiftWindow;
  /** The desk in a building of the player's (company/desk.ts). */
  private readonly desk: Desk;
  /** The window of whatever the player has set up and is working at (workshop.ts). */
  private readonly workshop: Workshop;
  /** What the bag held when the gift window opened, to tell what was given. */
  private giftBag: Record<string, number> | null = null;
  private almanac!: Almanac;
  private cooking!: Cooking;
  private readonly messages: MessagePage;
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
  chests = Chests.load();
  /** `store`: the player's building whose store it opens, `items` being a copy of it. */
  private openChest: { prop: Prop; title: string; items: (Stack | null)[]; store?: string } | null = null;
  private heroSaved = "";
  private heroSaveTimer = 0;
  /** Recent outfits' recoloured sheets, by look. */
  private lookSheets = new Map<string, SpriteSheet>();
  /** Layer sheets as loaded, and their recoloured copies by "layer|look". Layer sheets are
   *  small, so all are kept. */
  private layerLoads = new Map<string, Promise<{ sheet: SpriteSheet; depth: ImageBitmap | null }>>();
  private layerSheets = new Map<string, DepthLayer>();
  /** Recent outfits' layers merged into one sheet, by outfit. */
  private mergedLayers = new Map<string, SpriteSheet>();

  readonly ctx: CanvasRenderingContext2D;
  /** The regions loaded and every spatial question about them, in world metres (world.ts). */
  readonly world: World;
  dpr = 1;
  /** Who travels with the player (party.ts); their state is kept in `people`. */
  readonly party: Party;
  /** Who works for the player's company (company/staff.ts). */
  readonly staff: Staff;
  readonly ledger: Ledger;
  /** The names of the small plants (the landscape's decoration). */
  private smallPlants?: Set<string>;
  /** The person whose gear and bag are open in the panel. */
  private trading: string | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** Loaded sheets: the explorer always, others for the current map's spawns (loadMap). */
    readonly sheets: Partial<Record<SheetKey, SpriteSheet>>,
    readonly landscape: Landscape,
    index: WorldIndex,
  ) {
    this.world = new World(index);
    const game = this;
    this.ctx = canvas.getContext("2d")!;
    this.builder = new MapBuilder(
      (id) => this.fetchMap(id),
      // An outdoor map's fields: (size * RES + 1)^2 samples of 29 bytes.
      (id) => (index.maps[id] ? (index.maps[id].size * RES + 1) ** 2 * 29 : null),
    );
    // Companions on the explorer's own sheet; the others' load when someone comes who needs one.
    sheets.adventurer = sheets.explorer;
    strangersFrom(() => this.people.strangers);
    employeesFrom(() => this.people.company);
    this.ledger = new Ledger({
      get people() { return game.people; },
      kit: (id) => this.party.kit(id),
      small: (name) => (this.smallPlants ??= new Set(Object.values(this.landscape.assets).filter((a) => a.meta.decor).map((a) => a.meta.name))).has(name),
      picked: (map, index, until) => {
        if (!this.live.holds(map, index, until)) this.trades.gone(map, index);
      },
      sees: (c, f, aids) => this.live.sees(c, f, aids),
      fighting: (c) => this.live.fighting(c),
      placed: (map) => !!this.regionById(map),
      moved: () => (this.living.dayTimer = 0),
      get staff() { return game.staff; },
      wild: (map, slot, hp) => this.living.struck(map, slot, hp),
      clip: (state) => {
        const anim = sheets.explorer!.meta.animations[`${state}_s`];
        return anim ? anim.frames.length / (anim.fps * (DEFS.explorer.animSpeed[state] ?? 1)) : 1;
      },
      run: sheets.explorer!.meta.move_speed_world_units_per_s.run,
    }, new Routes({ maps: index.maps, places: index.places ?? {} }));
    loadSheet(RIDER_SHEET)
      .then((sheet) => (this.riderSheet = sheet))
      .catch(() => console.warn(`No rider sheet ${RIDER_SHEET}: riding is off (build it in sprite_generator)`));
    for (const [key, sheet] of Object.entries(sheets) as [SheetKey, SpriteSheet][]) {
      this.sheetLoads.set(key, Promise.resolve(sheet));
    }
    this.input = new Input(canvas);
    this.heroSaved = JSON.stringify(this.hero);
    this.party = new Party({
      get hero() { return game.hero; },
      get people() { return game.people; },
      note: (n) => this.note(n),
      bark: (id, text) => this.bark(id, text),
      near: (id) => {
        const n = this.personNpc(id);
        return !!n && n.c.alive && this.dist(n.c, this.player) <= TRADE_REACH;
      },
      changed: (id) => {
        this.redressPerson(id);
        this.syncHero();
      },
      joined: (id) => {
        const n = this.npcs.find((x) => x.who?.id === id);
        if (n) this.toMember(n);
      },
      left: (id) => {
        this.sendBack(id);
        const n = this.memberNpc(id);
        if (n) this.toTownsfolk(n);
        if (this.trading === id) this.trading = null;
      },
      fromCompany: (id) => this.staff.release(id, "party"),
    });
    this.staff = new Staff({
      get hero() { return game.hero; },
      get people() { return game.people; },
      kit: (id) => this.party.kit(id),
      note: (n) => this.note(n),
      changed: (id) => this.redressPerson(id),
      fromParty: (id) => {
        this.party.leave(id, "company");
        if (this.trading === id) this.trading = null;
      },
      sent: (id) => {
        // Nobody has a place at an inn and a bunk: theirs at the inn is given up at once.
        this.tendVisitors();
        const n = this.memberNpc(id);
        if (n) this.toTownsfolk(n);
        this.living.dayTimer = 0;
      },
      left: (id, from) => {
        this.sendBack(id, from);
        this.living.dayTimer = 0;
      },
      doing: (c) => this.ledger.status(c, this.people.clock).text,
      recall: (c) => {
        const at = this.live.spot(c);
        if (at) this.ledger.recall(c, this.people.clock, at);
      },
    });
    this.panel = new Panel({
      get hero() { return game.hero; },
      get player() { return game.player; },
      get explorer() { return game.player.anim.sheet; },
      note: (n) => this.note(n),
      heroChanged: () => this.syncHero(),
      unveil: (maps) => this.islandMap.unveil(maps),
      unveiled: (maps) => this.islandMap.unveiled(maps),
      dropItem: (i) => this.dropItem(i),
      placeItem: (i) => this.placeItem(i),
      moveChest: () => this.moveChest(),
      get chest() { return game.openChest && { ...game.openChest, movable: game.movable(game.openChest.prop) }; },
      get people() { return game.people; },
      chestChanged: () => this.chestChanged(),
      closeChest: () => this.shutChest(),
      party: this.party,
      mapName: (id) => this.world.index.places?.[id]?.name ?? this.world.index.maps[id]?.name ?? id,
      memberStatus: (id) => {
        const n = this.personNpc(id);
        if (!n) return { hp: 0, maxHp: 1, alive: false, near: false };
        return { hp: n.c.hp, maxHp: n.c.maxHp, alive: n.c.alive, near: n.c.alive && this.dist(n.c, this.player) <= TRADE_REACH };
      },
      get trading() { return game.trading; },
      figure: (id) => this.figure(id),
      showBag: () => this.openBook("person", "bag"),
      travelBy: (id) => this.travelBy(id),
      lookUp: (id) => this.almanac.lookUp(id, "bag"),
      setTrading: (id) => {
        if (id) this.shutChest();
        this.trading = id;
      },
    });
    this.dialogue = new Dialogue((i) => this.answer(i), () => this.openGifts());
    this.shopWindow = new ShopWindow(() => this.closeShop());
    this.giftWindow = new GiftWindow(() => this.closeGifts(), () => this.closeGifts());
    this.desk = new Desk({
      get hero() { return game.hero; },
      get company() { return game.people.company; },
      get people() { return game.people; },
      rng: this.rng,
      staff: this.staff,
      ledger: this.ledger,
      islandMap: this.islandMap,
      world: index,
      mapName: (id) => this.world.index.places?.[id]?.name ?? this.world.index.maps[id]?.name ?? id,
      figure: (id) => this.figure(id),
      changed: () => {
        this.syncHero();
        this.saveHero();
        this.people.save();
      },
      close: () => this.closeDesk(),
      furnish: () => {
        this.closeDesk();
        this.furnish();
      },
    });
    this.workshop = new Workshop({
      get hero() { return game.hero; },
      get people() { return game.people; },
      take: (id, n, source) => this.take(id, n, source),
      practise: (skill, amount) => this.practise(skill, amount),
      study: (craft, ranks) => {
        const amount = ranks * schoolPractice;
        if (craft === "stealth") this.practise("stealth", amount);
        else for (const n of this.hero.practiseIn([[craft, amount]])) this.note(n);
      },
      changed: () => {
        this.tendFires();
        this.syncHero();
        this.saveHero();
        this.people.save();
      },
      move: () => this.moveFixture(),
      takeDown: () => this.takeDown(),
      work: (prop, plan, again) => {
        this.closeWorkshop();
        this.trades.startWork({ kind: "make", prop, plan, again, t: 0, need: 0, swing: 0 });
      },
      close: () => this.closeWorkshop(),
    });
    this.almanac = new Almanac({
      get hero() { return game.hero; },
      get people() { return game.people; },
      picture: (kind, variant, person) => this.picture(kind, variant, person),
      plant: (name) => this.plantArt(name),
      inParty: (id) => this.party.has(id),
      get places() { return game.world.index.places ?? {}; },
      island: () => (this.islandMap.overworld ? {
        image: this.islandMap.overworld, view: this.world.index.overworld, maps: this.world.index.maps,
        fog: (ctx: CanvasRenderingContext2D) => this.islandMap.drawFog(ctx), known: (x: number, y: number) => this.islandMap.known(x, y),
      } : null),
      section: (s, tab) => (s === "almanac" || s === "quests" ? this.openBook(s) : this.openBook(s, tab)),
      showOnMap: (at, caption) => {
        this.openBook("map");
        this.islandMap.mapFocus = { at, caption };
        this.islandMap.mapLookAt(at, Math.max(this.islandMap.mapView.zoom, 2.5));
      },
      cook: (key) => {
        this.openBook("cooking", "pot");
        this.cooking.fill(key);
      },
      backTo: (page) => this.openBook(page === "bag" ? "person" : "cooking", page),
      note: (n) => this.note(n),
      readySpell: (id) => {
        const note = this.hero.readySpell(id);
        this.note(note ?? { text: `${SPELLS[id].name} kept ready in Equip: Q takes it up, a right click casts it`, color: "#e8e0c8" });
        this.saveHero();
      },
    });
    this.cooking = new Cooking({
      get hero() { return game.hero; },
      get people() { return game.people; },
      note: (n) => this.note(n),
      gainXp: (n) => {
        for (const note of this.hero.gainXp(n)) this.note(note);
        this.syncHero();
      },
      helper: (skill) => {
        const n = this.helper(skill);
        return n && { name: n.who!.def.name, level: n.kit!.skill(skill) };
      },
      practise: (skill, amount) => this.trades.learn(skill, amount),
      changed: () => {
        this.saveHero();
        this.watch();
      },
      close: () => this.closeBook(),
      lookUp: (id) => this.almanac.lookUp(id, "pot"),
      lookUpRecipe: (key) => this.almanac.lookUpRecipe(key, "pot"),
    });
    this.hotbar = new Hotbar({
      get hero() { return game.hero; },
      use: (i) => this.useHotbar(i, false),
      note: (n) => this.note(n),
      changed: () => this.saveHero(),
      get aiming() { return game.aiming?.index ?? null; },
      cooldown: (id) => this.spellWait[id] ?? { left: 0, of: 1 },
      hold: (at) => {
        const note = at === null ? this.hero.putAway() : this.hero.hold(at);
        if (note) this.note(note);
        this.syncHero();
        this.saveHero();
      },
      holdSpell: (id) => {
        const h = this.hero;
        const note = h.readySpell(id);
        const at = h.readySpells.indexOf(id);
        if (note) this.note(note);
        else if (at >= 0) h.hold(at);
        if (h.heldSpell === id) this.note({ text: `${SPELLS[id].name} in hand: right-click to cast`, color: "#e8e0c8" });
        this.syncHero();
        this.saveHero();
      },
      nock: (id) => {
        this.note(this.hero.chooseArrows(id));
        this.saveHero();
      },
    });
    this.messages = new MessagePage(() => this.people.messages);
    this.book = new Book({
      choose: (tab) => (this.book.open && this.book.tab === tab ? this.closeBook() : this.openBook(tab)),
      turnTo: (tab, sub) => this.openBook(tab, sub),
      // The almanac's tabs under Person and Cooking show their counts; the Bag and the Pot none.
      subCount: (_tab, sub) => (sub === "bag" || sub === "pot" ? null : this.almanac.count(sub as AlmanacTab)),
      close: () => this.closeBook(),
      mapClick: (x, y) => void (this.floorShown || this.islandMap.mapClick(x, y)),
      mapPin: (x, y) => (this.floorShown ? null : this.islandMap.pinAt(x, y)),
      setPin: (pin, name) => this.islandMap.setPin(pin, name),
      mapZoom: (by, at) => this.islandMap.mapZoom(by, at),
      mapPan: (dx, dy) => this.islandMap.mapPan(dx, dy),
    }, {
      "person/bag": this.panel.root, person: this.almanac.root, party: this.panel.root, almanac: this.almanac.root, quests: this.almanac.root,
      "cooking/pot": this.cooking.root, cooking: this.almanac.root, messages: this.messages.root,
    });
    this.menu = new Menu({
      slots: () => this.slots(),
      save: (slot, name) => this.saveSlot(slot, name),
      defaultName: () => this.defaultSaveName(),
      load: (slot) => this.loadSlot(slot),
      newGame: () => this.newGame(),
    });
    this.roomsChanged();
    this.resize();
    // The canvas fills what the panel leaves; it changes with the window and the panel.
    new ResizeObserver(() => this.resize()).observe(canvas);
    const img = new Image();
    img.onload = () => (this.islandMap.overworld = img);
    img.src = `${MAPS}${index.overworld.image}`;
  }

  // ------------------------------------------------------------------- maps

  /** The region the player is in (a map loaded): its data, and its GameMap for changing props. */
  get region(): Region {
    return this.world.here!;
  }

  /**
   * Loads a compiled map and puts the player in it: at `arrival` (metres, in this map's own
   * coordinates, as doors, exits and saves give it) when coming from another map, otherwise at
   * the map's start.
   */
  async loadMap(id: string, arrival: Vec2 | null = null): Promise<void> {
    // A region half placed by the streamer is finished first (during the fade).
    if (this.placingSteps) {
      while (!this.placingSteps.next().done);
      this.placingSteps = null;
    }
    // An outdoor map placed already (a neighbour streamed in, or the map left for an
    // interior) is used as it is: built, its props placed and its ground painted.
    const stale = this.worldStale;
    const placed = stale ? null : (this.world.placed(id) ?? null);
    // Its pictures load while it is built; a sewer floor has no file to read them from until it is made.
    const made = !!sewerOf(id);
    const built = placed ? null : (await Promise.all([
      this.builder.take(id),
      made ? null : this.fetchMap(id).then((text) => this.picturesOf(JSON.parse(text) as CompiledMap)),
    ]))[0];
    if (made && built) await this.picturesOf(built.data);
    const data = placed ? placed.data : built!.data;
    if (!stale) this.living.noteAll();  // the maps being left: who there is dead or hurt
    // Leaving the outdoors for an interior: the world there is set aside as it is, its
    // creatures and people where they stood, for the way back out (section 9 of the design).
    if (!stale && this.world.here) this.live.clear();
    if (!stale && this.world.here && !this.region.data.interior && data.interior) this.living.suspend();
    this.shutChest();
    if (this.world.here && !this.region.data.interior && data.interior) this.outside = this.player ? { ...this.player.pos } : null;
    else if (!data.interior) this.outside = null;
    if (data.interior && !this.outside) {
      // Indoors without having come in (a game loaded there): the door leading in.
      const origins = Object.fromEntries(Object.entries(this.world.index.maps).map(([k, m]) => [k, m.origin])) as Record<string, [number, number]>;
      const w = worldPoint(placeId(id), [0, 0], this.world.index.places ?? {}, origins);
      this.outside = w ? { x: w[0], y: w[1] } : null;
    }
    const wasIndoors = !this.world.here || this.region.data.interior;
    // Another game's regions (a game loaded, a new one) go now, as the new one comes in.
    if (stale) {
      this.worldStale = false;
      this.resetWorld();
    }
    // Placed by the streamer while this load was building it: this load's copy is used.
    const twin = placed ? null : this.world.placed(id);
    if (twin) this.dropRegion(twin);
    if (stale) this.living.suspended = null;
    const region = this.world.enter(placed ?? this.placeRegion(data, built!.fields));
    const resumed = !data.interior && this.living.suspended?.region === region ? this.living.suspended : null;
    // Out to another map than the one set aside: what the game put down there goes.
    if (!data.interior && this.living.suspended && !resumed) this.living.stripAdded([...this.living.suspended.state.live.keys()]);
    this.living.suspended = data.interior ? this.living.suspended : null;
    if (data.interior) {
      this.terrain = new Terrain(region.map, this.landscape.ground, region.props, this.landscape.shadowOpacity, region.origin);
      this.terrain.hidden = (p) => this.trades.regrowing(p);
    } else {
      if (!this.worldTerrain) {
        this.worldTerrain = new WorldTerrain(this.landscape.ground, this.landscape.shadowOpacity);
        this.worldTerrain.hidden = (p) => this.trades.regrowing(p);
      } else if (wasIndoors) this.worldTerrain.resume();
      this.worldTerrain.add(region);
      this.terrain = this.worldTerrain;
      // A teleport (travel, a game loaded) leaves the regions placed before far behind.
      const at = arrival ? region.at(arrival) : region.spawn;
      for (const r of [...this.world.regions]) if (r !== region && r.distance(at.x, at.y) > PLACED_RADIUS * 1.5) this.dropRegion(r);
    }
    this.takeRegion(region);
    this.sewers.arrived(id);
    this.swarms.arrived();
    this.rings.arrived();
    // Plants that grew back while the player was elsewhere come back now.
    if (placed) this.trades.regrow();
    this.tendFires();
    this.sleep = null;
    this.blankets.clear();

    const at = this.world.nearestClear(arrival ? region.at(arrival) : region.spawn, 0.4);
    if (!this.player) this.spawnPlayer(at);
    else {
      this.player.pos = at;
      this.playerPath = null;
      this.attackTarget = null;
    }
    this.settleRoom();
    this.doorLock = true;
    this.trades.carcasses.clear();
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
    // The party's sheets, which a game just loaded may not have yet.
    await Promise.all(this.party.members.map((m) => this.sheet(bodyOf(personOf(m.id))).catch(() => {})));
    // The map shows once its ground is ready and every creature and person on it is in
    // (their sheets loaded, at once when already prefetched).
    // Party members come along; everyone else stays behind.
    for (const n of this.npcs) {
      const m = n.who && this.party.member(n.who.id);
      if (m && n.brain instanceof CompanionBrain) m.hp = n.c.hp;
    }
    this.npcs = [];
    this.brains.clear();
    this.barks = [];
    if (resumed) {
      // Back out to the world as it was left: everyone where they stood. The clock has moved
      // on, and the day, respawns and regrowth catch up as they run.
      this.tendVisitors();
      this.living.resume(resumed);
      for (const n of this.npcs) this.brains.set(n.c, n.brain);
      this.spawnParty(at);
      ++this.loads;
      this.living.dayPlaced = true;
      this.forgetStrangers();
      this.prefetchNeighbours(data);
      return;
    }
    this.living.clearLive();
    this.spawnParty(at);
    const load = ++this.loads;
    this.living.dayPlaced = false;
    this.tendVisitors();
    await this.living.goLive(region, false);
    if (load !== this.loads) return;
    this.living.dayPlaced = true;
    this.forgetStrangers();
    // Neighbours load once this map's own animals are in, so they never compete with them.
    if (this.region === region) this.prefetchNeighbours(data);
  }

  /** Makes a region the player's map for the game's own purposes: its props, piles and name.
   *  Arriving by a load (a door, a teleport), nothing is held over from the map before (work,
   *  things being placed or walked to); walking over a seam (`crossing`), all of it goes on,
   *  since the map behind is still there. */
  private takeRegion(region: Region, crossing = false): void {
    const data = region.data;
    this.mapName = data.name;
    // What lies on the ground here: things set down on an outdoor map are gone after a few
    // days (someone came by); indoors they stay.
    if (!data.interior) this.chests.forgetPiles(data.id, this.people.clock - PILE_HOURS);
    if (crossing) return;
    this.pendingUse = null;
    this.pendingPickup = null;
    this.hoveredPile = null;
    this.hoveredDesk = null;
    this.hoveredRock = null;
    this.placing = null;
    this.pendingPlace = null;
    this.hoveredPiece = null;
    if (!this.people.company.at(region.id)) this.furnishing = false;
    this.trades.work = null;
    this.trades.pendingWork = null;
    this.trades.treeLoads.clear();
    this.trades.plantLoads.clear();
  }

  /** A region by its map's id, if it is placed (the player's, or an outdoor one). */
  regionById(id: string): Region | null {
    return this.world.here?.id === id ? this.region : (this.world.placed(id) ?? null);
  }

  /** The region a prop stands in (the player's, if it is not placed now). */
  regionOfProp(prop: Prop): Region {
    return (prop.region !== undefined && this.regionById(prop.region)) || this.region;
  }

  /** The standing props of every placed region: what can be seen, clicked and used, across a
   *  seam too (indoors, only the room's). */
  standingProps(): Prop[] {
    const rs = this.world.regions;
    return rs.length === 1 ? rs[0].standing : rs.flatMap((r) => r.standing);
  }

  /** The standing props drawn last frame: what the pointer can be over. (Hover is tested
   *  every frame; going through every live map's props for it each time was slow.) */
  screenProps(): Prop[] {
    return this.drawnProps ?? this.standingProps();
  }
  private drawnProps: Prop[] | null = null;









  /** Smiths' furnaces burn while someone works at them and are banked otherwise: at meals, in
   *  the evening, or when the smith is dead. */
  private tendFires(): void {
    for (const prop of this.standingProps()) {
      if (!fireOf(prop)?.worked) continue;
      const state = this.worked(prop) ? LIT : BANKED;
      if (prop.state !== state) setState(this.regionOfProp(prop), prop, state);
    }
  }

  private worked(prop: Prop): boolean {
    if (prop.fixture) return (this.people.furnaces[prop.id!]?.end ?? 0) > this.people.clock;
    const region = this.regionOfProp(prop);
    const near = (p: Vec2) => Math.hypot(p.x - prop.pos.x, p.y - prop.pos.y) < FIRE_REACH;
    return folk().some(([id, def]) => {
      if (this.people.all[id]?.dead) return false;
      const stop = stopNow(def, this.people.clock);
      if (!stop?.acts?.includes("work")) return false;
      const { map, spot } = placeOf(stop);
      const at = map === region.data.id ? region.spots[spot] : undefined;
      if (!at || !near({ x: at[0], y: at[1] })) return false;
      // Still on the way there: not until they arrive (one already burning is left to burn).
      const npc = this.npcs.find((n) => n.who?.id === id);
      return !npc || prop.state === LIT || near(npc.c.pos);
    });
  }

  /**
   * Walks the player on into a placed neighbour, with no fade: it becomes the player's map.
   * It is live already (they came within the live radius of it), so its creatures and
   * people are about.
   */
  private crossInto(region: Region): void {
    this.world.enter(region);
    this.takeRegion(region, true);
    this.trades.regrow();
    if (!this.living.state.live.has(region.id)) void this.living.goLive(region, true);
    this.prefetchNeighbours(region.data);
  }



  /**
   * A built map as a region, its props placed (as saved: states changed, chests moved, plants
   * picked over), not yet in the world. Grown-back plants are forgotten.
   */
  private placeRegion(data: CompiledMap, fields: Fields): Region {
    const steps = this.regionSteps(data, fields);
    let step = steps.next();
    while (!step.done) step = steps.next();
    return step.value;
  }

  /** placeRegion a step at a time (the map, then its props a batch at a time), yielding
   *  between them. */
  private *regionSteps(data: CompiledMap, fields: Fields): Generator<void, Region> {
    const id = data.id;
    const region = new Region(new GameMap(data, fields));
    const props: Prop[] = [];
    const count = data.props.length / 4;
    for (let from = 0; from < count; from += PLACE_BATCH) {
      yield;
      const batch = placeProps(region, this.landscape, data, this.saved[id] ?? {}, from, from + PLACE_BATCH);
      for (const pr of batch) this.trades.dressRock(region, pr);
      props.push(...batch);
    }
    // Furniture the player has moved stands where they put it (before the ground is painted).
    const own = !!this.people.company.at(id);
    if (own) markFurniture(region, props, data);
    for (const pr of props) {
      const m = pr.piece && this.chests.movedTo(id, pr.piece.key);
      if (m) setDown(region, pr, { x: m.x, y: m.y }, m.yaw);
    }
    // What the player has set up comes last: the map's own props keep their numbers.
    for (const f of this.chests.fixturesOn(id)) {
      const pr = newProp(this.landscape, ITEMS[f.item].fixture!.asset, f, f.yaw, id);
      if (!pr) continue;
      pr.id = f.id;
      pr.fixture = f.item;
      setDown(region, pr, { x: f.x, y: f.y });
      props.push(pr);
    }
    const picked = this.people.foraged[id];
    const settled = this.ledger.settled(this.people.clock);
    if (picked) for (const [k, until] of Object.entries(picked)) if (until <= settled) delete picked[+k];
    for (const k of Object.keys(picked ?? {})) {
      const bush = props[+k];
      if (bush && !bush.asset.meta.decor && PLANTS[bush.asset.meta.name]) setState(region, bush, PICKED);
    }
    region.props = props;
    region.standing = props.filter((p) => !p.asset.meta.decor && !p.asset.meta.deck);
    if (own) settleSpots(region);
    return region;
  }

  /** Places a map built around the player into the world and its ground, a step at a time. */
  private *placeSteps(data: CompiledMap, fields: Fields, gen: number): Generator<void, void> {
    const region = yield* this.regionSteps(data, fields);
    yield;
    if (gen !== this.worldGen || this.world.placed(data.id)) return;
    this.world.place(region);
    yield;
    yield* this.worldTerrain!.adding(region);
    // Sheets for its creatures, ready for when the player walks in.
    for (const k of spawnKinds(data)) this.sheet(k).catch(() => {});
  }

  /** Lets go of an outdoor region placed around the player: its blockers and ground. */
  private dropRegion(region: Region): void {
    this.living.goCold(region.id);
    this.world.drop(region);
    this.worldTerrain?.remove(region);
    this.trimSheets();
  }

  /** Lets go of every region placed (a new game, a game loaded: their props' states are the
   *  old game's). */
  private resetWorld(): void {
    for (const r of [...this.world.regions]) if (!r.data.interior) this.worldTerrain?.remove(r);
    this.world.clear();
    this.worldGen++;
    this.placingSteps = null;
    this.streaming = null;
  }

  /**
   * Streams the regions around the player outdoors (section 8 of the design): those within
   * BUILT_RADIUS are built ahead in the workers, the nearest within PLACED_RADIUS not yet
   * placed is placed (one at a time), and those past 1.5 times that are dropped.
   */
  private stream(dt: number): void {
    // A region being placed goes on, a few milliseconds a frame.
    if (this.placingSteps) {
      const until = performance.now() + PLACE_BUDGET_MS;
      do {
        if (this.placingSteps.next().done) {
          this.placingSteps = null;
          break;
        }
      } while (performance.now() < until);
    }
    if ((this.streamTimer -= dt) > 0) return;
    this.streamTimer = STREAM_EVERY;
    if (!this.player || !this.world.here || this.region.data.interior || !this.worldTerrain) return;
    const p = this.player.pos;
    let next: { id: string; d: number } | null = null;
    for (const [id, m] of Object.entries(this.world.index.maps)) {
      const dx = Math.max(0, m.origin[0] - p.x, p.x - (m.origin[0] + m.size));
      const dy = Math.max(0, m.origin[1] - p.y, p.y - (m.origin[1] + m.size));
      const d = Math.hypot(dx, dy);
      const placed = this.world.placed(id);
      if (placed) {
        if (placed !== this.region && d > PLACED_RADIUS * 1.5) this.dropRegion(placed);
        continue;
      }
      if (d < BUILT_RADIUS && id !== this.streaming) {
        this.builder.ahead(id).catch((err) => {
          if (!(err instanceof DroppedBuild)) console.warn(`build ${id}:`, err);
        });
      }
      if (d < PLACED_RADIUS && (!next || d < next.d)) next = { id, d };
    }
    // Regions near enough go live, ahead of the player; far enough, cold. Not while a map is
    // loading (it makes its own live).
    if (this.living.dayPlaced) {
      for (const r of this.world.regions) {
        const d = r.distance(p.x, p.y);
        if (r === this.region || d <= LIVE_RADIUS) void this.living.goLive(r, true);
        else if (d > LIVE_RADIUS * 1.5) this.living.goCold(r.id);
      }
    }
    if (!next || this.streaming || this.placingSteps) return;
    const id = next.id;
    const gen = this.worldGen;
    this.streaming = id;
    this.builder.take(id).then(async (b) => {
      await this.picturesOf(b.data);
      return b;
    }).then(
      (b) => {
        if (this.streaming === id) this.streaming = null;
        if (gen !== this.worldGen || this.world.placed(id)) return;
        this.placingSteps = this.placeSteps(b.data, b.fields, gen);
      },
      (err) => {
        if (this.streaming === id) this.streaming = null;
        console.warn(`place ${id}:`, err);
      },
    );
  }

  /** The pictures of all that stands on a map: its props, what the player has set up there, and
   *  the rocks that may be put in place of its own (Trades.dressRock). */
  private picturesOf(data: CompiledMap): Promise<void> {
    const { company } = this.people;
    const own = company.at(data.id);
    const brought = own ? (company.buildings[own].brought ?? []) : [];
    const fixtures = [...this.chests.fixturesOn(data.id).map((f) => f.item), ...brought].flatMap((item) => ITEMS[item]?.fixture?.asset ?? []);
    return this.landscape.need([...data.propAssets, ...fixtures, ...Object.values(ROCK_SHAPES)]);
  }

  /** A map's JSON as it is in this game: a room of the player's as it has been built (company/works.ts), any other
   *  as compiled. */
  private async fetchMap(id: string): Promise<string> {
    const { company } = this.people;
    const text = await this.fetchFile(roomFile(company, id));
    return company.at(id) ? JSON.stringify(roomAsBuilt(company, JSON.parse(text) as CompiledMap)) : text;
  }

  /** Rooms of these buildings (or of any) are not as they were: a copy built ahead is let go of, and the places
   *  people walk between in them are those of the rooms as they are now. */
  private roomsChanged(buildings = Object.keys(BUILDINGS)): void {
    const { places, larger = {} } = this.world.index;
    for (const id of buildings) {
      for (const room of BUILDINGS[id].rooms) {
        this.builder.forget(room);
        const small = (this.smallRooms[room] ??= places[room]);
        const large = this.people.company.buildings[id]?.larger && larger[room];
        if (large || small) places[room] = large || small;
      }
    }
  }

  /** Work on the player's buildings that is due is done, but in the one they are in. */
  private tendWorks(): void {
    if (this.transition || !this.world.here) return;
    const { company, clock } = this.people;
    const done = finishWorks(company, clock, company.at(this.region.id));
    if (!done.length) return;
    this.roomsChanged(done);
    this.people.save();
  }

  /** A compiled map's JSON, fetched once (prefetching starts it early). */
  private fetchFile(id: string): Promise<string> {
    let load = this.mapLoads.get(id);
    if (!load) {
      // A floor of the sewers has no file: a worker makes it (sewerrun.ts).
      const made = this.sewers.text(id);
      if (made !== null) return Promise.resolve(made);
      load = fetch(`${MAPS}${id}.json`).then((res) => {
        if (!res.ok) throw new Error(`Failed to load map ${id}`);
        return res.text();
      });
      load.catch(() => this.mapLoads.delete(id)); // a failed load is tried again next time
      this.mapLoads.set(id, load);
    }
    return load;
  }

  /** Starts loading and building the maps reachable from this one (through exits and doors)
   *  and the sheets their spawns need, so walking through is quick. Errors only cost the head
   *  start. */
  private prefetchNeighbours(data: CompiledMap): void {
    const next = new Set<string>();
    for (const edge of EDGES) for (const n of data.edges[edge].neighbours) next.add(n.to);
    for (const door of data.doors) next.add(this.sewers.ahead(door));
    for (const id of next) {
      if (this.world.placed(id)) continue;
      this.builder
        .ahead(id)
        .then((b) => Promise.all(spawnKinds(b.data).map((k) => this.sheet(k))))
        .catch((err) => {
          if (!(err instanceof DroppedBuild)) console.warn(`prefetch ${id}:`, err);
        });
    }
  }

  /** When the player has walked on past the edge of their map into a placed neighbour, a
   *  little past it (CROSS_MARGIN) so stepping to and fro on the edge does not change maps
   *  each step: crossInto, no fade. Ground not yet placed can't be walked on (World). */
  private checkCrossing(): void {
    if (this.transition || this.region.data.interior) return;
    const p = this.player.pos;
    if (this.region.holds(p.x, p.y)) return;
    const there = this.world.regionAt(p.x, p.y);
    if (there && there !== this.region && this.region.distance(p.x, p.y) > CROSS_MARGIN) this.crossInto(there);
  }

  /** Whether a door stays shut to the player: it needs a world flag not yet set. */
  private locked(door: Door): boolean {
    return (!!door.needs && !this.people.world.includes(door.needs)) || this.sewers.guarded(door);
  }

  /** Goes through a door (a building, a cave mouth, an interior's way out) when the player
   *  reaches its door point. */
  private checkDoor(): void {
    if (this.transition) return;
    const p = this.player.pos;
    const door = this.region.doors.find((d) => Math.hypot(p.x - d.x, p.y - d.y) < DOOR_REACH);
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
    if (this.locked(door)) {
      this.doorLock = true;
      this.note({ text: door.shut ?? "The way is shut", color: "#e8e0c8" });
      return;
    }
    if (door.sewer) {
      this.doorLock = true;
      this.sewers.take(door);
      return;
    }
    // In from outside to a building made larger, its door is not where it was.
    const own = this.region.data.interior ? null : this.people.company.at(door.to);
    const [x, y] = (own && this.people.company.buildings[own].larger && this.world.index.larger?.[door.to]?.start) || door.arrive;
    this.changeMap(door.to, { x, y });
  }

  /** Fades out, loads another map with the player at `arrival`, and fades in. */
  /** Fades out, loads a map (arriving at `arrival`, or its start), runs `then`, fades in. */
  changeMap(to: string, arrival: Vec2 | null, then?: () => void, fade = FADE): void {
    this.transition = { t: 0, phase: "out", fade };
    const go = async () => {
      await new Promise((r) => setTimeout(r, fade * 1000));
      this.transition = { t: 0, phase: "loading", fade };
      await this.loadMap(to, arrival);
      then?.();
      this.transition = { t: 0, phase: "in", fade };
    };
    go().catch((err) => {
      console.error(err);
      this.transition = null;
    });
  }

  /** The door under the cursor: the ground round its door point, or the doorway drawn above
   *  it (outside, the door stands a step behind its point, into the building). The nearest. */
  private pickDoor(cssX: number, cssY: number): Door | null {
    const { x: sx, y: sy } = this.cursorScreen(cssX, cssY);
    const ground = screenToWorld(sx, sy);
    const back = this.region.data.interior ? 0 : 0.5;
    let best: Door | null = null;
    let near = Infinity;
    for (const d of this.region.doors) {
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

  /** The desk the player's company is run from, in a building of theirs. */
  private isDesk(prop: Prop): boolean {
    return prop.id === DESK && !!this.people.company.at(this.regionOfProp(prop).id);
  }

  /** The prop that can be used (a gate, a chest, a bed, the player's desk) under the cursor, if any. */
  private pickUsable(cssX: number, cssY: number): Prop | null {
    const { x: sx, y: sy } = this.cursorScreen(cssX, cssY);
    let best: Prop | null = null;
    for (const prop of this.screenProps()) {
      // A chest opens only if it is placed with an id (it holds things); other props with
      // states (a gate) change state. A plant's states (picked over) are the game's to set,
      // not the player's: clicking one forages it (jobAt).
      // Nor is a smith's fire (tendFires), or a rock (mined, by jobAt).
      if (PLANTS[prop.asset.meta.name] || prop.rock || (fireOf(prop)?.worked && !prop.fixture)) continue;
      if (!prop.sign && (prop.asset.meta.furniture === "chest" ? !isChest(prop) : !prop.asset.meta.states && !isBed(prop) && !this.isDesk(prop) && !prop.fixture)) continue;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      // A gate is mostly gaps between its bars: anywhere in the box round it answers.
      const gate = !prop.sign && !prop.fixture && prop.asset.meta.states && prop.asset.meta.furniture !== "chest" && !isBed(prop) && !this.isDesk(prop);
      if (!(gate ? inOpaqueBox : opaqueAt)(prop.asset, prop.variant, sx - at.x, sy - at.y)) continue;
      if (!best || prop.pos.x + prop.pos.y > best.pos.x + best.pos.y) best = prop;
    }
    return best;
  }

  /** Moves a prop to its next state, unless that would shut it on someone. */
  private useProp(prop: Prop): void {
    if (prop.sign) {
      this.note({ text: prop.sign, color: "#e8d8a8" });
      this.sewers.read(prop);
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
      const store = this.people.company.at(this.regionOfProp(prop).id);
      if (store) this.openChest = { prop, title: `${upperFirst(BUILDINGS[store].name)}: the store`, items: this.storeOf(store, this.regionOfProp(prop)), store };
      else {
        const { items, coins } = this.chests.open(this.regionOfProp(prop).id, prop.id!, prop.loot);
        this.sewers.stock(prop);
        this.openChest = { prop, title: prop.asset.meta.name, items };
        if (coins) {
          // Coins go straight to the purse; both are saved now, so they are found only once.
          this.hero.coins += coins;
          this.note({ text: `+${coinText(coins)}`, color: "#e0a070" });
          this.chests.save();
          this.saveHero();
        }
      }
      for (const st of this.openChest.items) if (st) this.people.journal.item(st.id);
      setState(this.regionOfProp(prop), prop, "open");
      this.openBook("person", "bag");
      return;
    }
    if (prop.asset.meta.furniture === "chest") return;  // furniture, with nothing in it
    if (isBed(prop)) {
      this.goToBed(prop);
      return;
    }
    if (this.isDesk(prop)) {
      this.openDesk(prop);
      return;
    }
    if (prop.fixture) {
      this.openWorkshop(prop);
      return;
    }
    const states = Object.keys(prop.asset.meta.states ?? {});
    if (!states.length || !prop.state) return;
    const before = prop.state;
    const next = states[(states.indexOf(before) + 1) % states.length];
    const region = this.regionOfProp(prop);
    setState(region, prop, next);
    if (this.characters.some((c) => c.alive && !this.world.isClear(c.pos.x, c.pos.y, c.radius * 0.6))) {
      setState(region, prop, before);
      return;
    }
    if (prop.id) {
      const id = region.id;
      this.saved[id] = { ...(this.saved[id] ?? {}), [prop.id]: next };
      this.saveStates();
    }
  }

  /** The store of a building of the player's, as squares, with whatever its chests held of
   *  their own (from before it was theirs) put into it. */
  private storeOf(building: string, room: Region): (Stack | null)[] {
    this.gatherStore(building, room);
    return this.people.company.squares(building);
  }

  /** Moves what a building's chests still hold of their own into its store: the one in this room, and any
   *  it had when there were more of them. */
  private gatherStore(building: string, room: Region): void {
    const company = this.people.company;
    for (const chest of room.standing.filter(isChest)) this.chests.get(room.id, chest.id!);
    for (const own of this.chests.on(BUILDINGS[building].rooms)) {
      own.forEach((st, i) => {
        if (st) company.put(building, st.id, st.qty);
        own[i] = null;
      });
    }
    this.chests.save();
    this.people.save();
  }

  /** Something was put in or taken from the open chest. */
  private chestChanged(): void {
    const open = this.openChest;
    if (open?.store) {
      this.people.company.keep(open.store, open.items);
      this.people.save();
    } else this.chests.save();
  }

  /** Shuts the open chest, if any: its lid closes and the panel stops showing it. Chests are
   *  not saved open, so every chest starts shut. */
  private shutChest(): void {
    const open = this.openChest;
    if (!open) return;
    this.openChest = null;
    const region = this.regionOfProp(open.prop);
    if (region.standing.includes(open.prop)) setState(region, open.prop, "closed");
  }

  private saveStates(): void {
    void writeRecords({ [AUTOSAVE.states]: this.saved });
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

  /** A kind's sheet, fetched when first asked for and kept while it is wanted (trimSheets; the
   *  explorer's comes with the game). */
  sheet(key: SheetKey): Promise<SpriteSheet> {
    this.sheetUsed.set(key, performance.now());
    let load = this.sheetLoads.get(key);
    if (!load) {
      load = loadSheet(SHEETS[key]).then((sheet) => (this.sheets[key] = sheet));
      load.catch(() => this.sheetLoads.delete(key));
      this.sheetLoads.set(key, load);
    }
    return load;
  }

  /** Makes a kind's loaded sheet ready in these colour variants (recoloured in a worker, once
   *  each), so its creatures spawn without recolouring in the frame. */
  async variants(key: SheetKey, names: Iterable<string>): Promise<void> {
    this.sheetUsed.set(key, performance.now());
    const base = this.sheets[key]!;
    const wanted = [...new Set(names)].filter((v) => base.meta.variants?.[v]);
    const fresh = wanted.filter((v) => !this.variantLoads.has(`${key}/${v}`));
    if (fresh.length) {
      const load = loadVariants(base, fresh).then(
        (made) => made.forEach((sheet) => this.variantSheets.set(`${key}/${sheet.variant}`, sheet)),
        (err) => console.warn(`${key} variants:`, err),
      ).then(() => fresh.forEach((v) => this.variantsIn.add(`${key}/${v}`)));
      for (const v of fresh) this.variantLoads.set(`${key}/${v}`, load);
    }
    await Promise.all(wanted.map((v) => this.variantLoads.get(`${key}/${v}`)));
  }

  /** Whether a kind can be drawn in a variant at once. If not, it is sent for: ask again later. */
  dressedIn(key: SheetKey, variant: string): boolean {
    const base = this.sheets[key];
    if (base && (!base.meta.variants?.[variant] || this.variantsIn.has(`${key}/${variant}`))) return true;
    this.sheet(key).then(() => this.variants(key, [variant])).catch(() => {});
    return false;
  }

  /**
   * Lets go of the sheets of kinds not about, longest unused first, while all those loaded come
   * to more than SHEETS_KEPT: all of those met on a long walk would come to some GB, more than
   * many graphics cards hold. One wanted again is loaded again.
   */
  private trimSheets(): void {
    const size = ({ image }: SpriteSheet) => image.width * image.height * 4;
    const sizes = new Map<string, number>();
    for (const [key, sheet] of Object.entries(this.sheets)) if (sheet) sizes.set(key, size(sheet));
    for (const [id, sheet] of this.variantSheets) {
      const key = id.slice(0, id.indexOf("/"));
      sizes.set(key, (sizes.get(key) ?? 0) + size(sheet));
    }
    let total = [...sizes.values()].reduce((a, b) => a + b, 0);
    if (total <= SHEETS_KEPT) return;
    const now = performance.now();
    const wanted = this.living.kindsAbout();
    for (const k of ["explorer", "adventurer", ...this.party.members.map((m) => bodyOf(personOf(m.id)))]) wanted.add(k as SheetKey);
    for (const [key, used] of [...this.sheetUsed].sort((a, b) => a[1] - b[1])) {
      if (total <= SHEETS_KEPT) return;
      if (wanted.has(key)) {
        this.sheetUsed.set(key, now);
        continue;
      }
      // Lately asked for: whoever did may not have used it yet.
      if (now - used < SHEET_IDLE_MS || !this.sheets[key]) continue;
      total -= sizes.get(key) ?? 0;
      const { meta } = this.sheets[key]!;
      for (const [id, drawn] of this.pictures) if (drawn[0].meta === meta) this.pictures.delete(id);
      delete this.sheets[key];
      this.sheetLoads.delete(key);
      this.sheetUsed.delete(key);
      for (const kept of [this.variantLoads, this.variantsIn, this.variantSheets]) {
        for (const id of [...kept.keys()]) if (id.startsWith(`${key}/`)) kept.delete(id);
      }
    }
  }

  /** A loaded sheet in a colour variant, recoloured here and now if it is not ready (variants). */
  sheetIn(key: SheetKey, variant: string): SpriteSheet {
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

  private spawnPlayer(at: Vec2 = this.world.nearestClear(this.region.spawn, 0.4)): void {
    this.ridden = null;
    this.mountTarget = null;
    this.player = new Character(DEFS.explorer, this.sheets.explorer!, "player", { ...at });
    this.player.anim.facing = "se";
    // A bow needs arrows equipped (Hero.arrows).
    this.player.mayAttack = () => {
      if (!this.hero.usesArrows || this.hero.nockable()) return true;
      if (this.noArrowsSaid > 1.5) this.note({ text: "No arrows equipped: put some in Arrows, under your gear (E)", color: "#ff7a64" });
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
    this.tentacles = [];
    this.flames = [];
    this.scorches = [];
    this.aiming = null;
    this.syncHero();
    this.player.hp = this.player.maxHp;
    this.hero.meals = [];
    this.hero.me = this.hero.maxMe;
    this.playerPath = null;
    this.attackTarget = null;
  }

  /** After a death: the player wakes whole again, by the bed they last slept in, or where the
   *  game begins if they have slept in none. */
  private riseAgain(): void {
    this.endTalk();
    // A share of the purse is gone.
    const lost = Math.floor(this.hero.coins * DEATH_PURSE_LOSS);
    this.hero.coins -= lost;
    if (lost) this.saveHero();
    const bed = this.people.bed;
    this.changeMap(bed?.map ?? this.world.index.start.map, bed ? { x: bed.at[0], y: bed.at[1] } : null, () => {
      this.spawnPlayer(bed ? this.world.nearestClear(this.region.at({ x: bed.at[0], y: bed.at[1] }), 0.4) : undefined);
      this.note({ text: bed ? `You wake in ${this.mapName}` : "You wake where your road began", color: "#f3ead0", big: true });
      if (lost) this.note({ text: `Your purse is ${coinText(lost)} lighter`, color: "#ff7a64" });
    });
  }

  /** The nearest water a body can stand in (a swamp pool, a lake's shallows), within
   *  POOL_REACH metres of a point; the point itself if there is none. */
  poolNear(p: Vec2): Vec2 {
    for (let ring = 0; ring <= POOL_REACH; ring += 0.5) {
      const steps = ring === 0 ? 1 : Math.max(8, Math.round(ring * 6));
      for (let a = 0; a < steps; a++) {
        const q = { x: p.x + Math.cos((a / steps) * Math.PI * 2) * ring, y: p.y + Math.sin((a / steps) * Math.PI * 2) * ring };
        if (this.world.onGround(q.x, q.y) && this.world.depthAt(q.x, q.y) > POOL_DEPTH + 0.05 && this.world.isClear(q.x, q.y, 0.5)) return q;
      }
    }
    return p;
  }





















  // ---------------------------------------------------------------- the party

  private dist(a: Character, b: Character): number {
    return Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
  }

  /** Someone's character here, whatever they are to the player. */
  private personNpc(id: string): Npc | undefined {
    return this.npcs.find((n) => n.who?.id === id);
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
      const def = personOf(m.id);
      if (!def?.companion) return;
      const a = Math.PI * 0.75 + i * 0.9;
      const spot = this.world.nearestClear({ x: at.x + Math.cos(a) * 1.2, y: at.y + Math.sin(a) * 1.2 }, 0.4);
      const npc = this.living.makeNpc(bodyOf(def), spot, "base", { id: m.id, def });
      if (m.hp !== undefined) npc.c.hp = Math.max(1, Math.min(m.hp, npc.c.maxHp));
      this.toMember(npc);
      this.npcs.push(npc);
    });
  }

  /** People made up (strangers.ts) whom the player never had to do with are forgotten once they
   *  are gone: neither here nor in the world set aside outside. */
  private forgetStrangers(): void {
    const about = new Set([...this.npcs, ...(this.living.suspended?.state.npcs ?? [])].map((n) => n.who?.id));
    this.people.forget((id) => about.has(id) || this.trading === id);
  }

  /** Brings the visitors at the inns up to the clock (visitors.ts). */
  tendVisitors(): void {
    if (tendVisitors(this.people, this.rng, (id) => this.talking?.npc.who?.id === id)) this.forgetStrangers();
    const came = this.player ? tendNotices(this.people, this.rng) : [];
    for (const s of came) this.people.company.tell(this.people.clock, { kind: "applicant", text: `Someone has come about your notice at ${innName(s.stay!.inn)}` });
    if (came.length) this.people.save();
  }

  /** Whether the player is in talk with someone. */
  talkingTo(n: Npc): boolean {
    return this.talking?.npc === n;
  }

  /** Someone's kit has changed (redress), if they are about. */
  private redressPerson(id: string): void {
    const n = this.personNpc(id);
    if (n) this.redress(n.c);
  }

  /** Someone made up who has left the party, or the company, makes for their inn: at once, if it is
   *  in the town they are in (`from`, a map: the player's, if left out), else they are some hours
   *  on the road. */
  private sendBack(id: string, from = this.region.id): void {
    const s = this.people.strangers[id];
    if (!s) return;
    const places = this.world.index.places ?? {};
    const inn = Object.values(INNS).find((i) => i.keeper === s.inn);
    const town = inn && outdoorMap(places, inn.places[0].seat.split("/")[0]);
    backToInn(this.people, this.rng, id, town && outdoorMap(places, from) === town ? 0 : STAYS.travel);
  }

  /** Puts someone new, made up for the occasion, at a point in the player's map, once their
   *  sheet has come. They stay about until the map is left or goes cold: for trying things out,
   *  as the inns' visitors come by themselves (tendVisitors). */
  async addStranger(at: Vec2, wish: StrangerWish = {}): Promise<string> {
    const s = makeStranger(this.rng, { taken: Object.values(this.people.strangers), keeperName: (id) => PEOPLE[id].name, ...wish });
    const load = this.loads;
    await this.sheet(s.kind).catch(() => {});
    if (load !== this.loads) return s.id;  // the player has gone elsewhere meanwhile
    this.people.strangers[s.id] = s;
    const npc = this.living.makeNpc(s.kind, this.world.nearestClear(at, 0.4), "base", { id: s.id, def: personOf(s.id) });
    npc.keep = { wander: 1 };
    (npc.brain as AnimalBrain).keep = npc.keep;
    this.npcs.push(npc);
    return s.id;
  }

  /** Catches the company up with the clock, in the order things happen: what its people do, and each
   *  evening the wages. */
  private tendCompany(): void {
    this.tendWorks();
    const { clock } = this.people;
    for (let pay = this.staff.due(); pay <= clock; pay = this.staff.due()) {
      if (!this.ledger.tend(pay)) return;
      this.staff.update(pay);
    }
    if (this.ledger.tend(clock)) this.staff.update(clock);
  }

  /** Of an evening, a line on what has gone on with the company that the player should know; not in a fight or a
   *  talk, when it waits. */
  private tendNews(): void {
    const { company, clock } = this.people;
    if (clock - company.newsAt < 1) return;
    const p = this.player;
    if (!p.alive || this.talking || this.shopWindow.open || this.sleep || this.transition || p.sinceCombat < 5) return;
    if (this.foes().some((f) => this.dist(f, p) < 15)) return;
    const news = company.news(clock);
    if (news) this.note({ text: news.text, color: news.good ? "#a9c77a" : "#e0846f", big: true });
  }

  /** Development only: `game.company.skip(24)` in the console lets so many hours pass at once, and F7
   *  gives the player a company at work (makeCompany in debug.ts). */
  readonly company = {
    skip: (hours: number): void => {
      this.people.clock += hours;
      this.tendCompany();
      this.living.resetDays();
      this.people.save();
    },
    /** A fight worked out and for real, side by side (company/trial.ts). */
    trial: import.meta.env.DEV ? async (t: import("./company/trial").Trial) =>
      (await import("./company/trial")).trial(this as unknown as import("./company/trial").TrialGame, this.ledger.host, t) : undefined,
  };

  /** Development only (F4 on the dev server, or `game.callStrangers(6, { rank: "master" })` in
   *  the console): people for hire round the player. */
  callStrangers(count = 4, wish: StrangerWish = {}): Promise<string[]> {
    const p = this.player.pos;
    return Promise.all(Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return this.addStranger({ x: p.x + Math.cos(a) * 2.2, y: p.y + Math.sin(a) * 2.2 }, wish);
    }));
  }

  /** Someone joins: they follow and fight with the player. */
  private toMember(n: Npc): void {
    if (n.seat) this.living.standUp(n);
    const old = n.brain;
    const slot = this.members.length;
    const brain = new CompanionBrain(n.c, slot, {
      foes: () => this.foes(),
      focus: () => this.focus,
      ranged: () => !!n.kit?.shoots,
      careful: true,
      caster: () => !!n.kit && (this.party.order(n.who!.id) === "range" ? harmsFromAfar(n.kit) && !n.kit.shoots : fightsByMagic(n.kit)),
      cast: (target) => this.memberCast(n, target),
      arms: (close) => this.takeArms(n, close, this.party.order(n.who!.id) !== "own"),
      order: () => this.party.order(n.who!.id),
    });
    if (listens(old)) brain.listening = old.listening;
    n.brain = brain;
    this.brains.set(n.c, brain);
    n.c.faction = "player";
    n.leaving = undefined;
  }

  /** Someone leaves the party: back to their own business. In the map they live in they go
   *  home; anywhere else they walk off and are gone, to be found at home again. */
  toTownsfolk(n: Npc): void {
    const old = n.brain;
    const id = n.who!.id;
    if (keepsDays(personOf(id))) {
      // Back to their day: the next look at the clock sends them to where it has them.
      const brain = new AnimalBrain(n.c, { ...n.c.pos }, this.rng);
      if (old instanceof CompanionBrain && old.listening) brain.listening = old.listening;
      n.brain = brain;
      n.home = { ...n.c.pos };
      n.day = { stop: null, out: false };
      this.brains.set(n.c, brain);
      n.c.faction = "neutral";
      n.c.crouched = false;
      n.leaving = undefined;
      this.members.forEach((m, i) => ((m.brain as CompanionBrain).slot = i));
      this.living.dayTimer = 0;
      return;
    }
    const spawn = this.region.spawns.find((g) => g.person === id);
    const home = spawn ? this.world.nearestClear({ x: spawn.at[0], y: spawn.at[1] }, 0.5) : this.awayFromPlayer(n.c);
    const brain = new AnimalBrain(n.c, home, this.rng);
    brain.keep = spawn ? { wander: spawn.wander, acts: spawn.acts } : { wander: 0.5 };
    if (old instanceof CompanionBrain && old.listening) brain.listening = old.listening;
    n.brain = brain;
    n.home = home;
    this.brains.set(n.c, brain);
    n.c.faction = "neutral";
    n.c.crouched = false;
    n.leaving = spawn ? undefined : 12;
    // The rest of the party closes up.
    this.members.forEach((m, i) => ((m.brain as CompanionBrain).slot = i));
  }

  /** A clear point some way from the player, for someone walking off. */
  awayFromPlayer(c: Character): Vec2 {
    const dx = c.pos.x - this.player.pos.x;
    const dy = c.pos.y - this.player.pos.y;
    const d = Math.hypot(dx, dy) || 1;
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4, Math.PI]) {
      const a = Math.atan2(dy / d, dx / d) + turn;
      const p = { x: c.pos.x + Math.cos(a) * 14, y: c.pos.y + Math.sin(a) * 14 };
      if (this.world.onGround(p.x, p.y) && this.world.isClear(p.x, p.y, c.radius) && this.world.findPath(c.pos, p, c.radius)) return p;
    }
    return { ...c.pos };
  }

  /** Whom the player is fighting: who they were sent at, or whoever they last struck, for a while. */
  private get focus(): Character | null {
    if (this.attackTarget) return this.attackTarget;
    const { struck } = this;
    return struck?.c.alive && this.time - struck.at < FOCUS_SECS ? struck.c : null;
  }

  /** Living characters hostile to the party: monsters, and animals fighting back. */
  foes(): Character[] {
    return this.npcs
      .filter((n) => n.c.alive && !(n.c.flying && !n.c.def.flyer) && !n.c.hidden && !this.under(n.c) && (n.c.faction === "monster"
        || (n.brain instanceof AnimalBrain && n.brain.mode === "fight" && (!n.brain.foe || n.brain.foe.faction === "player"))))
      .map((n) => n.c);
  }

  /** One of the deep, sunk out of reach (defs.ts, deep). */
  private under(c: Character): boolean {
    return !!c.def.deep && c.lurk > 0.6;
  }

  /** Whom a monster goes for: the nearest of the player and the party (the player a little
   *  before others). */
  private quarry(c: Character, guard: Npc[] = [...this.members, ...this.allies, ...this.live.fighters]): Character {
    let best = this.player;
    let bestD = this.player.alive ? this.dist(c, this.player) - 0.5 : Infinity;
    for (const m of guard) {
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
  kitOf(c: Character): Hero | null {
    if (c === this.player) return this.hero;
    return this.npcOf(c)?.kit ?? null;
  }

  /** A line over a member's head (or the player's, if they are not on this map). */
  private bark(id: string, text: string): void {
    const n = this.npcs.find((x) => x.who?.id === id);
    if (!n) {
      this.note({ text: `${personOf(id)?.name ?? id}: ${text}`, color: "#e8e0c8" });
      return;
    }
    this.barks = this.barks.filter((b) => b.c !== n.c);
    this.barks.push({ c: n.c, text, t: 0 });
  }

  /** Members eat and drink from their bags when hurt, and catch up when lost. Those who have left walk off and are gone. */
  private updateMembers(dt: number): void {
    const p = this.player;
    for (const n of this.npcs) {
      const c = n.c;
      if (n.leaving !== undefined) {
        n.leaving -= dt;
        // Out of the door (a visitor moving on, living.ts seeOff).
        if (n.brain instanceof AnimalBrain && n.brain.arrived) n.leaving = 0;
        if (n.leaving <= 0 || (this.dist(c, p) > 12 && n.leaving < 8)) n.leaving = 0;
        continue;
      }
      if (!(n.brain instanceof CompanionBrain) || !n.kit) continue;
      const kit = n.kit;
      c.maxHp = kit.maxHp;
      const m = this.party.member(n.who!.id);
      if (!c.alive) continue;
      // No healing by itself: what they have eaten mends them, and a night's sleep.
      // A filth fever stops all mending.
      if (!c.ailments.fever) c.hp = Math.min(c.maxHp, c.hp + (kit.mealRegen + kit.regen(c.sinceCombat >= REST_AFTER)) * dt);
      kit.tickMeals(dt);
      n.eat = Math.max(0, (n.eat ?? 0) - dt);
      const fighting = c.sinceCombat < 4;
      const due = c.hp + kit.mealLeft;  // what they will be at once their meals have mended them
      const low = fighting ? c.hp < c.maxHp * BADLY_HURT : due < c.maxHp * 0.6 && c.sinceCombat > 8;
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
        c.pos = this.world.nearestClear({ x: p.pos.x - p.aimDir.x * 1.5, y: p.pos.y - p.aimDir.y * 1.5 }, 0.4);
      }
    }
    if (this.npcs.some((n) => n.leaving === 0)) {
      this.npcs = this.npcs.filter((n) => n.leaving !== 0);
      this.forgetStrangers();
    }
    // The open kit closes when its owner is gone or far off.
    const t = this.trading && this.personNpc(this.trading);
    if (this.trading && (!t || this.dist(t.c, p) > TRADE_LEAVE)) this.trading = null;
    this.barks = this.barks.filter((b) => (b.t += dt) < BARK_TIME && this.npcs.some((n) => n.c === b.c));
  }

  // ------------------------------------------------------------ World impl

  moveBody(c: Character, dx: number, dy: number): void {
    const r = c.radius;
    const nx = c.pos.x + dx;
    const ny = c.pos.y + dy;
    // Each body keeps to where it may go (mayGo); the player goes anywhere walkable.
    if (c !== this.player && !this.living.mayGo(c, nx, ny)) return;
    if (c.def.deep) {
      // One of the deep keeps to deep water, sliding along its edge (dead, it washes in).
      const least = c.alive ? c.def.deep.depth : WASH_DEPTH;
      const open = (x: number, y: number) => this.waterDepth({ x, y }) >= least && this.world.isClear(x, y, r, true, true);
      if (open(nx, ny)) c.pos = { x: nx, y: ny };
      else if (open(nx, c.pos.y)) c.pos = { x: nx, y: c.pos.y };
      else if (open(c.pos.x, ny)) c.pos = { x: c.pos.x, y: ny };
      return;
    }
    // A flying creature passes over everything, but for the rock a cave is cut in.
    if (c.flying) {
      const open = (x: number, y: number) => !this.world.inRock(x, y);
      if (open(nx, ny)) c.pos = { x: nx, y: ny };
      else if (open(nx, c.pos.y)) c.pos = { x: nx, y: c.pos.y };
      else if (open(c.pos.x, ny)) c.pos = { x: c.pos.x, y: ny };
      return;
    }
    // Try the full move, then slide along each axis. Swimmers may go into deep water, and
    // floaters drift over it.
    const swim = !!c.def.animal?.swims || !!c.def.floats;
    if (this.world.isClear(nx, ny, r, true, swim)) c.pos = { x: nx, y: ny };
    else if (this.world.isClear(nx, c.pos.y, r, true, swim)) c.pos = { x: nx, y: c.pos.y };
    else if (this.world.isClear(c.pos.x, ny, r, true, swim)) c.pos = { x: c.pos.x, y: ny };
  }

  waterDepth(p: Vec2): number {
    if (!this.world.onGround(p.x, p.y) || this.world.onDeck(p.x, p.y)) return 0;
    return this.world.depthAt(p.x, p.y);
  }

  groundSpeed(p: Vec2): number {
    return this.world.onGround(p.x, p.y) ? this.world.speedAt(p.x, p.y) : 1;
  }

  /** Called on an attack animation's hit frame: everyone in the cone takes damage, or with a
   *  bow an arrow is loosed along the aim. */
  resolveAttack(att: Character): void {
    const a = att.attack;
    const kit = this.kitOf(att);
    // Chopping a tree: the axe bites wood, not whoever is by.
    if ((att === this.player && this.trades.work?.kind === "chop") || this.live.cuts(att)) return;
    if (att === this.player && (this.trades.work?.kind === "mine" || this.trades.work?.kind === "make")) return this.trades.struck();
    if (kit) {
      const mark = att === this.player && this.mark && this.canHit(att, this.mark, true, this.mark) ? this.mark : null;
      // A charged staff or wand looses its spell, while it has a charge.
      const charged = kit.charged;
      if (charged && kit.useCharge()) {
        const e = SPELLS[charged.spell].effect;
        if (e.kind === "bolt") {
          // A volley fans out about the aim, as the spell does.
          if (mark?.flying) this.leadMark(att, mark, e.speed);
          const aim = Math.atan2(att.aimDir.y, att.aimDir.x);
          const n = e.count ?? 1;
          for (let i = 0; i < n; i++) {
            const t = aim + (((i - (n - 1) / 2) * (e.spread ?? 0)) * Math.PI) / 180;
            this.launchBolt(att, { x: Math.cos(t), y: Math.sin(t) }, e, charged.power ?? 1, spellKind(charged.spell), mark);
          }
        }
        att.sinceCombat = 0;
        const name = ITEMS[kit.gear.main!].name;
        if (att === this.player && kit.chargesLeft(kit.gear.main!) === 0) this.note({ text: `The ${name} is spent`, color: "#c9b994" });
        return;
      }
      const shot = WEAPONS[kit.weapon].shot;
      if (shot) {
        // An arrow from the Arrows squares: what it adds to the bow's harm, what it harms by, and what
        // it may leave. (Someone hired gathers up most of theirs, and has plain ones when they are gone.)
        let ammo: string | undefined;
        if (att === this.player) {
          ammo = this.hero.nock() ?? undefined;
          if (!ammo) return;
          this.practiseWeapon("air");
          this.saveHero();
        }
        const theirs = att !== this.player && kit.usesArrows ? kit.nockable() : null;
        if (theirs && this.rng() < ARROW_SPENT) kit.spendArrow(theirs);
        const am = ITEMS[ammo ?? theirs ?? ""]?.ammo;
        if (mark?.flying) this.leadMark(att, mark, shot.speed);
        this.arrows.push({
          pos: { x: att.pos.x + att.aimDir.x * 0.4, y: att.pos.y + att.aimDir.y * 0.4 },
          dir: { ...att.aimDir }, speed: shot.speed, left: shot.range, from: att, knockback: a.knockback,
          kind: am?.kind ?? WEAPONS[kit.weapon].kind, inflicts: am?.inflicts ?? a.inflicts,
          plus: am?.damage, drawn: kit.drawn, ammo, ...this.flightAt(att, mark),
        });
        att.sinceCombat = 0;
        return;
      }
    }
    // A breath of fire (a dragon's): the cone runs on for its seconds (updateBreaths).
    if (!kit && a.breath) {
      this.breaths = this.breaths.filter((b) => b.from !== att);
      this.breaths.push({ from: att, attack: a, t: 0, tick: 0.2, dir: { ...att.aimDir } });
      att.sinceCombat = 0;
      return;
    }
    // Tentacles (a kraken's), fanned about its aim (updateTentacles).
    if (!kit && a.tentacles) {
      const { count, spread } = a.tentacles;
      const aim = Math.atan2(att.aimDir.y, att.aimDir.x);
      for (let i = 0; i < count; i++) {
        const t = aim + ((i - (count - 1) / 2) * spread * Math.PI) / 180;
        this.tentacles.push({ from: att, attack: a, phase: "out", dir: { x: Math.cos(t), y: Math.sin(t) }, len: att.radius, held: null, goal: null, t: 0, hp: 0, battered: 0, seed: this.rng() * 10 });
      }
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
        kind: a.kind ?? "pierce", inflicts: a.inflicts, damage: a.damage, missile: a.missile, ...this.flightAt(att, null),
      });
      att.sinceCombat = 0;
      return;
    }
    if (kit && WEAPONS[kit.weapon].kind === "cut") this.living.cutWebs(att);
    if (att.faction === "player" && this.tentacles.length) this.strikeTentacles(att, kit);
    const victims = this.meleeVictims(att, att === this.player ? this.lunge(att) : this.pounce(att));
    for (const c of victims) this.hit(att, c, a);
    if (victims.includes(this.player)) {
      if (a.leap) this.people.journal.saw(att.def.sheet, a.state === "swoop" ? "swoop" : a.state === "claw" ? "lunge" : "pounce");
      if (a.state === "spin") this.people.journal.saw(att.def.sheet, "spin");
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

  /** Practice for the weapon in the player's hand (or a member's): a swing at nothing, or a
   *  blow on `c`. */
  private practiseWeapon(what: "air" | "hit", c?: Character, crit = false, member?: Npc): void {
    const kit = member?.kit ?? this.hero;
    const skill = kit.weaponSkill;
    const level = kit.skills[skill].level;
    const amount = what === "air"
      ? weaponPractice(level, "air")
      : weaponPractice(level, c!.faction === "neutral" ? "tame" : "foe", c!.def.xp);
    if (member) this.memberPractise(member, skill, crit ? amount * 2 : amount);
    else this.practise(skill, crit ? amount * 2 : amount);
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
  private arrowPath(from: Character, dir: Vec2, range: number, mark: Character | null = null): { end: Vec2; victim: Character | null } {
    const STEP = 0.2;
    let pos = { x: from.pos.x + dir.x * 0.4, y: from.pos.y + dir.y * 0.4 };
    for (let left = range; left > 0; left -= STEP) {
      const step = Math.min(STEP, left);
      pos = { x: pos.x + dir.x * step, y: pos.y + dir.y * step };
      if (!this.world.onGround(pos.x, pos.y) || this.world.blocksArrow(pos.x, pos.y)) return { end: pos, victim: null };
      for (const c of this.characters) {
        if (!this.canHit(from, c, true, mark)) continue;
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
   *  monster high in the air, and a bird on the wing only if it is the `mark` aimed at (others
   *  pass under it). */
  private canHit(att: Character, c: Character, ranged = false, mark: Character | null = null): boolean {
    if (!c.alive || c.hidden || c.blink > 0 || c === att || this.under(c)) return false;
    if (c.flying && !c.def.flyer && c !== mark) return false;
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
  private hit(att: Character, c: Character, a: Pick<AttackDef, "damage" | "knockback" | "kind" | "inflicts" | "heavy" | "pull" | "unavoidable"> & { magic?: boolean; splash?: boolean; plus?: number }): void {
    // A nimble foe rolls aside from what it sees coming (defs.ts, dodge).
    if (c.def.dodge && !a.unavoidable && c !== this.player && this.faces(c, att, 120) && this.rng() < c.def.dodge) {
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
    if (defKit && !a.magic && !a.unavoidable && defKit.charm.dodge && this.rng() < defKit.charm.dodge) {
      this.floaters.push({ pos: { ...c.pos }, text: "Slipped", color: "#c9b994", t: 0, big: false });
      att.sinceCombat = 0;
      return;
    }
    // A weapon's own magic, on its blows and a bow's arrows (gear.ts, Edge).
    const edge = attKit && !a.magic && !a.splash ? attKit.edge : undefined;
    const crit = !!attKit && this.rng() < (a.magic ? SPELL_CRIT : attKit.critChance);
    const range = attKit && !a.magic ? attKit.damage : a.damage;
    let dmg = range[0] + Math.floor(this.rng() * (range[1] - range[0] + 1)) + (a.plus ?? 0);
    // Stronger for the level it lives at (deep in the sewers).
    if (att.might) dmg = Math.round(dmg * att.might.damage);
    if (crit) dmg = Math.round(dmg * CRIT_HARM);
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
    // Harm of a kind added to blows and arrows (gear.ts, harm: a potion of embers, gear that
    // burns), each against its own resistance; fire is counted apart, for its floater and for
    // what fire stops (a troll's mending).
    const added = attKit && !a.magic && !a.splash ? attKit.charm.harm ?? {} : {};
    let burn = added.fire ?? 0;
    for (const [k, n] of Object.entries(added) as [DamageKind, number][]) if (k !== "fire") dmg += Math.round(n * this.resistOf(c, k));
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
    const blocked = !!defKit && !a.unavoidable && this.rng() < defKit.blockChance;
    // A heavy blow (a bear's, an ogre's) breaks through a shield: half still lands.
    if (blocked) dmg = Math.max(1, Math.round(dmg * (1 - (a.heavy ? BLOCK_STOPS_HEAVY : BLOCK_STOPS))));
    if (defKit) dmg = defKit.damageTaken(dmg);
    // Nor does the moment's grace after another blow save anyone from it.
    if (a.unavoidable) c.invuln = 0;
    if (!c.takeHit(dmg, att, a.knockback + (edge?.knock ?? 0))) return;
    // A blade that drinks: a share of the harm comes back to the striker as HP.
    if (attKit?.charm.drain && !a.splash && att.alive) att.hp = Math.min(att.maxHp, att.hp + dmg * attKit.charm.drain);
    // Thorns: whoever strikes a wearer in reach takes harm back.
    const thorns = defKit?.charm.thorns;
    if (thorns && !a.magic && !att.attack.shot && att !== c && this.dist(att, c) < att.radius + c.radius + 3) this.scathe(att, thorns, c, "#c8e070");
    if (edge) this.edgeStrikes(att, attKit!, c, edge, dmg, raw);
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
    // A potion of rime (gear.ts, freeze): now and then a blow freezes the foe to the spot.
    const rime = attKit && !a.magic ? attKit.charm.freeze ?? 0 : 0;
    if (rime && c.alive && this.rng() < FREEZE_CHANCE) c.rooted = Math.max(c.rooted, rime);
    if (att === this.player && !a.magic) this.practiseWeapon("hit", c, crit);
    if (c === this.player) {
      this.practise("toughness", dmg / 4);
      if (this.hero.shielded) this.practise("shield", raw / 3 + (blocked ? 1 : 0));
      if (this.trades.work) this.trades.stopWork();
    }
    // The party learns by doing as the player does.
    if (att.faction === "player" || c.faction === "player") {
      const striker = !a.magic && att !== this.player ? [...this.members, ...this.live.fighters].find((n) => n.c === att) : undefined;
      if (striker) this.practiseWeapon("hit", c, crit, striker);
      const struck = c !== this.player ? [...this.members, ...this.live.fighters].find((n) => n.c === c) : undefined;
      if (struck) {
        this.memberPractise(struck, "toughness", dmg / 4);
        if (struck.kit!.shielded) this.memberPractise(struck, "shield", raw / 3 + (blocked ? 1 : 0));
      }
    }
    if (blocked) this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text: "Blocked", color: "#a9c4d8", t: 0, big: false });

    att.sinceCombat = 0;
    if (att === this.player && c.alive && !a.splash) this.struck = { c, at: this.time };
    // The beasts' own fights (a fox at a hen, wolves at a deer) do not jolt the screen.
    const ours = att.faction === "player" || c.faction === "player";
    if (ours) this.hitStop = Math.max(this.hitStop, crit ? 0.09 : 0.05);
    // Shrugged off: grey; hurting more than it should: orange.
    const fend = mult < 0.75 ? "#a8a49a" : mult > 1.25 ? "#ffb050" : null;
    this.floaters.push({
      pos: { ...c.pos },
      text: crit ? `${dmg}!` : `${dmg}`,
      color: c.faction === "player" ? "#ff6b5a" : crit ? "#ffd75e" : fend ?? (burn ? "#ff8a3c" : "#ffffff"),
      t: 0,
      big: crit,
    });
    if (c === this.player) this.shake = 0.3;
    this.brains.get(c)?.provoke(att);
    if (att.faction === "player" && c.def.animal?.kept && !c.def.guards) this.rouseDogs(c, att);
    this.rousePack(c, att);
    if (this.talking && (c === this.player || c === this.talking.npc.c)) this.endTalk();
    // The party's blows on a town up in arms are the player's too (a death among them is for good).
    if (att === this.player || (att.faction === "player" && this.uproarFoe(c))) this.wrongPerson(c, dmg);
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

  /** Someone on the player's side has hurt an animal that fights as a pack (defs.ts, packs: wild boars): the
   *  others of its kind near it go for them. */
  private rousePack(c: Character, att: Character): void {
    const near = c.def.packs;
    if (!near || att.faction !== "player" || c.faction === "player") return;
    for (const n of this.npcs) {
      if (n.c === c || n.c.def.sheet !== c.def.sheet || n.c.faction === "player" || this.dist(n.c, c) > near) continue;
      // (One already fighting someone of the party's stays on them.)
      if (!(n.brain instanceof AnimalBrain) || (n.brain.mode === "fight" && n.brain.foe?.alive)) continue;
      n.brain.defend(att);
    }
  }

  /** What a weapon's magic does after a blow has landed on `c` for `dmg` (`raw` before shield
   *  and armour): lightning leaps on,
   *  a burst hurts those about, and a brittle blade may shatter. */
  private edgeStrikes(att: Character, kit: Hero, c: Character, edge: WeaponEdge, dmg: number, raw: number): void {
    const near = (r: number) => this.characters
      .filter((o) => o !== c && this.canHit(att, o, true) && Math.hypot(o.pos.x - c.pos.x, o.pos.y - c.pos.y) <= r + o.radius)
      .sort((x, y) => Math.hypot(x.pos.x - c.pos.x, x.pos.y - c.pos.y) - Math.hypot(y.pos.x - c.pos.x, y.pos.y - c.pos.y));
    if (edge.harm?.chain) {
      const kind = edge.harm.kind;
      const tint = kind === "shock" ? "#fff2a0" : "#ffffff";
      this.leaps(att, c, edge.harm.chain, raw, tint, false, (o, n) => this.scathe(o, Math.max(1, Math.round(n * this.resistOf(o, kind))), att, tint));
    }
    if (edge.burst) {
      const b = edge.burst;
      const color = b.kind === "fire" ? "#ff9a3c" : b.kind === "frost" ? "#9fe3f2" : b.kind === "shock" ? "#fff2a0" : "#e0d0b0";
      this.bursts.push({ pos: { ...c.pos }, radius: b.radius, height: 0.6, color, t: 0, life: 0.45 });
      this.living.burnWebs(c.pos, b.radius, b.kind);
      const share = Math.max(1, Math.round(dmg * b.share));
      for (const o of near(b.radius)) this.hit(att, o, { damage: [share, share], knockback: 2, kind: b.kind, magic: true, splash: true });
    }
    if (edge.brittle && this.rng() < edge.brittle) {
      const id = kit.breakWeapon();
      const text = `The ${ITEMS[id].name} shatters!`;
      if (att === this.player) this.note({ text, color: "#ff7a64", big: true });
      else this.floaters.push({ pos: { x: att.pos.x, y: att.pos.y - 0.4 }, text, color: "#ff7a64", t: 0, big: true });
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
    const dead = this.npcOf(c);
    if (dead?.who && this.staff.has(dead.who.id)) {
      if (dead.brain instanceof WorkerBrain) return this.live.fell(dead);
      this.staff.died(dead.who.id);
    }
    const killedBy = att && this.npcOf(att);
    if (killedBy?.brain instanceof WorkerBrain) return this.live.kills(killedBy, c);
    if (att?.faction === "player") this.live.helped(c);
    const member = c.faction === "player" && c !== this.player ? this.npcOf(c) : undefined;
    if (member?.summoned) {
      member.summoned.left = Math.min(member.summoned.left, 1.2);
    } else if (member?.who) {
      this.memberDied(member);
    } else if (att && c !== this.player && att.faction === "player") {
      const killer = att !== this.player ? this.npcOf(att) : undefined;
      if (killer?.who && this.rng() < 0.3) this.party.bark(killer.who.id, "kill");
      if (c.def.animal?.kept) this.stockKilled(c);
      this.onKill(c);
    } else if (att?.def.hunts?.forQuests && c !== this.player && c.faction !== "player") {
      // A hunter whose kills count for quests (defs.ts, HuntDef.forQuests): no XP or loot.
      for (const n of this.people.killed(c.def.sheet)) this.note(n);
      this.people.save();
    }
  }

  /** A party member is dead (party.ts, died). The body lies where it fell, with their gear on
   *  it, until the player takes it: People.bodies, kept by tendBodies. */
  private memberDied(n: Npc): void {
    const id = n.who!.id;
    this.party.died(id);
    const region = this.world.regionAt(n.c.pos.x, n.c.pos.y) ?? this.region;
    this.trades.clearOfDoors(n.c);
    const at = region.toLocal(n.c.pos);
    if (this.party.laden(id)) this.people.bodies[id] = { map: region.id, at: [at.x, at.y] };
    this.lay(n, region.id);
    this.failQuests();
    // The rest of the party closes up.
    this.members.forEach((m, i) => ((m.brain as CompanionBrain).slot = i));
    this.people.save();
  }

  /** Makes someone's character a body of that map's, going nowhere. */
  lay(n: Npc, region: string): void {
    n.brain = new AnimalBrain(n.c, { ...n.c.pos }, this.rng);
    this.brains.set(n.c, n.brain);
    n.c.faction = "neutral";
    n.region = region;
    n.home = { ...n.c.pos };
    n.day = undefined;
  }

  /** The bodies of members who died, with their gear still on them, do not fade, and are there
   *  again whenever their map is. */
  private tendBodies(): void {
    for (const [id, b] of Object.entries(this.people.bodies)) {
      const region = this.regionById(b.map);
      if (!region || !(region === this.region || this.living.isLive(b.map))) continue;
      let n = this.npcs.find((x) => x.who?.id === id);
      if (!n) {
        const def = personOf(id);
        if (!this.sheets[bodyOf(def)]) {
          void this.sheet(bodyOf(def)).catch(() => {});
          continue;
        }
        n = this.living.makeNpc(bodyOf(def), region.at(b.at), coloursOf(def), { id, def }, b.map);
        n.c.hp = 0;
        n.c.die();
        n.c.anim.update(60);  // long since fallen
        this.lay(n, b.map);
        this.npcs.push(n);
      }
      n.c.deadTime = Math.min(n.c.deadTime, 9);
    }
  }

  /** The person whose body, still with its gear, this is (People.bodies). */
  fallenMember(c: Character): string | null {
    if (c.alive) return null;
    const id = this.npcOf(c)?.who?.id;
    return id && this.people.bodies[id] ? id : null;
  }

  /** Closes the quests under way that someone's death has made impossible. */
  private failQuests(): void {
    for (const q of Object.keys(this.people.quests)) {
      const lost = lostTo(q, this.people);
      if (lost) this.note(this.people.failQuest(q, lost));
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
  shrugs(c: Character, what: Ailment | "grab"): boolean {
    const ward = this.kitOf(c)?.charm.ward;
    const w = Math.max(ward?.[what] ?? 0, what === "root" ? (ward?.grab ?? 0) : 0);
    if (!w || this.rng() >= w) return false;
    this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text: "Shrugged off", color: "#c9e0b0", t: 0, big: false });
    return true;
  }

  /** Harm that is no blow (thorns, a lightning leap): straight off `c`'s HP, with a number. */
  private scathe(c: Character, damage: number, from: Character, color: string): void {
    if (!c.alive || damage <= 0) return;
    c.lose(damage);
    c.sinceCombat = 0;
    this.floaters.push({ pos: { ...c.pos }, text: `${damage}`, color, t: 0, big: false });
    this.brains.get(c)?.provoke(from);
    this.rousePack(c, from);
    if (c.hp > 0) return;
    c.die();
    this.fallen(c, from);
  }

  /** Leaves an ailment on `c` from a blow of `by`'s. The player learns what a foe can do to
   *  them by suffering it (the almanac). */
  private inflict(c: Character, f: Inflict, by: Character | null): void {
    if (this.shrugs(c, f.ailment)) return;
    const fresh = !c.ailments[f.ailment];
    c.afflict(f.ailment, f.seconds, (f.power ?? 0) * (by?.might?.damage ?? 1), by);
    if (fresh) this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text: AILMENTS[f.ailment].name, color: AILMENTS[f.ailment].tint, t: 0, big: false });
    if (c === this.player && by && by !== this.player) this.people.journal.suffered(by.def.sheet, f.ailment);
  }

  /** A tick of poison or bleeding (World): it hurts past armour and shields, and does not
   *  flinch the body or make it briefly unhittable as a blow does. */
  ailing(c: Character, ailment: Ailment, damage: number, from: Character | null): void {
    if (!c.alive) return;
    c.lose(damage);
    c.sinceCombat = 0;
    this.floaters.push({ pos: { ...c.pos }, text: `${damage}`, color: AILMENTS[ailment].tint, t: 0, big: false });
    if (c === this.player && this.trades.work) this.trades.stopWork();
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
        arrow.height += arrow.climb * step;
        if (!this.world.onGround(arrow.pos.x, arrow.pos.y) || this.world.blocksArrow(arrow.pos.x, arrow.pos.y)) {
          this.arrowFell(arrow, was);
          return false;
        }
        for (const c of this.characters) {
          if (!this.canHit(arrow.from, c, true, arrow.mark)) continue;
          if (Math.hypot(c.pos.x - arrow.pos.x, c.pos.y - arrow.pos.y) > c.radius + 0.12 + this.slack(arrow.from)) continue;
          if (arrow.missile && c === this.player) this.people.journal.saw(arrow.from.def.sheet, "throw");
          const strike = () => this.hit(arrow.from, c, { damage: arrow.damage ?? arrow.from.attack.damage, plus: arrow.plus, knockback: arrow.knockback, kind: arrow.kind, inflicts: arrow.inflicts });
          const bow = this.kitOf(arrow.from);
          if (bow) bow.holding(arrow.drawn ?? null, strike);
          else strike();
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
    if (!arrow.ammo || this.rng() >= ARROW_FOUND || !this.world.onGround(at.x, at.y)) return;
    const c = this.world.nearestClear(at, 0.15);
    if (Math.hypot(c.x - at.x, c.y - at.y) > 1 || this.waterDepth(c) > 0) return;
    const near = this.piles.find((p) => p.id === arrow.ammo && Math.hypot(p.pos.x - c.x, p.pos.y - c.y) < ARROW_GATHER);
    if (near) near.qty++;
    else this.piles.push({ id: arrow.ammo, qty: 1, pos: c, at: this.people.clock });
    this.chests.save();
  }

  // ---------------------------------------------------------------- update

  update(dt: number): void {
    this.time += dt;
    // The grate or a well asks something: the game waits for the answer.
    if (this.ask.open) {
      this.ask.update(this.canvas, this.input);
      this.mouseHeld = this.input.mouseDown[0];
      this.input.endFrame();
      return;
    }
    this.handleGlobalKeys();
    this.updateHotbar();
    this.updateBook(dt);
    if (this.desk.open) this.desk.update(dt);
    if (this.workshop.open) this.workshop.update(this.canvas, dt);
    // The menu pauses the game, and so do the book and the desk.
    if (this.menu.open || this.book.open || this.desk.open || this.workshop.open) {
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
      if (this.transition.phase === "in" && this.transition.t >= this.transition.fade) this.transition = null;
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
        this.note({ text: `${dateText(this.people.clock)}: you wake rested`, color: "#f3ead0", big: true });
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

    // Talking, or trading or giving at a shop or gift window, pauses the game too: only the
    // player's keys are read (to answer, or to move off and end it), and the two who talk
    // keep their animations. The frame that ends it does nothing more; play goes on the next.
    if (this.paused()) {
      this.updatePlayer(dt);
      if (this.paused()) {
        // The one talking turns to the player and gestures as they speak (their brain is
        // only listening); everyone else stands frozen.
        const them = this.talking?.npc;
        if (them) them.brain.update(dt, this.player, this.world);
        this.player.holdStill(dt);
        if (them && !this.seated(them.c)) them.c.holdStill(dt);
        else if (them) them.c.anim.update(dt);
        this.dialogue.update(this.canvas);
        this.shopWindow.update(this.canvas);
        this.giftWindow.update(this.canvas);
      }
      this.input.endFrame();
      return;
    }

    this.people.clock += (24 * dt) / DAY_SECONDS;
    if ((this.clockSaveTimer -= dt) <= 0) {
      this.clockSaveTimer = CLOCK_SAVE_EVERY;
      this.living.noteAll();
      this.people.save();
      this.saveWhere();
    }
    if ((this.living.dayTimer -= dt) <= 0) {
      this.living.dayTimer = DAY_TICK;
      this.living.keepDays();
      this.living.tendHorses();
    }
    if ((this.trades.regrowTimer -= dt) <= 0) {
      this.trades.regrowTimer = 2;
      this.trades.regrow();
      this.tendFires();
      this.watchFurnaces();
    }
    this.trades.settle();
    this.trades.dust.update(dt);
    this.updatePlayer(dt);
    this.people.journal.tick(dt);
    if ((this.watchTimer -= dt) <= 0) {
      this.watchTimer = 0.5;
      this.watch();
    }
    // New sightings are kept even if nothing else saves what people remember for a while.
    const journal = this.people.journal;
    // Both only ever go up, so their sum changes whenever either does.
    const journalVersion = journal.version + journal.explored.version;
    if ((this.journalSaveTimer -= dt) <= 0 && journalVersion !== this.journalSaved) {
      this.journalSaveTimer = 5;
      this.journalSaved = journalVersion;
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
      this.pendingUse = null;
      this.pendingPickup = null;
      this.pendingPlace = null;
      this.trades.pendingWork = null;
      this.mountTarget = null;
    }
    this.wild.hour = hourOf(this.people.clock);
    this.wild.lit = this.wisp > 0 || !!this.hero.charm.light;
    this.wildList = this.npcs.filter((n) => !n.who && !n.summoned && n.c.alive && !n.c.hidden).map((n) => ({ c: n.c, brain: n.brain }));
    // The party and allies, gathered once for every monster's quarry (not once a monster).
    const guard = [...this.members, ...this.allies, ...this.live.fighters];
    for (const n of this.npcs) n.brain.update(dt, n.brain instanceof Brain || n.brain instanceof DeepBrain ? this.quarry(n.c, guard) : this.player, this.world);
    this.uproar.update(dt);
    this.living.watchAmbushes();
    this.swarms.update(dt);
    this.living.updateWebs(dt);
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
    this.tendBodies();
    this.party.update(dt);
    this.tendCompany();
    this.live.update(dt);
    this.tendNews();
    this.memberWantsWord();
    this.separateBodies();
    this.living.respawnNpcs();
    this.trades.keepCarcasses(dt);
    this.stream(dt);
    this.sewers.update(dt);
    this.checkCrossing();
    this.living.tendLingering();
    this.checkDoor();
    this.rings.update();
    // A chest closes when the player walks away from it (or leaves the map).
    const open = this.openChest;
    if (open && (!this.regionOfProp(open.prop).standing.includes(open.prop)
      || Math.hypot(open.prop.pos.x - this.player.pos.x, open.prop.pos.y - this.player.pos.y) > USE_REACH + 1.5)) {
      this.shutChest();
    }

    const p = this.player;
    this.syncHero();
    if (p.alive) this.hero.regainMe(dt, p.sinceCombat <= 5);
    // Health does not come back by itself: food mends it for a while after eating, a potion
    // of vigour as it lasts (in a fight too), a good meal's mending out of a fight (gear.ts,
    // restRegen). A night's sleep mends all of it. A filth fever stops all mending.
    if (p.alive && !p.ailments.fever) p.hp = Math.min(p.maxHp, p.hp + (this.hero.mealRegen + this.hero.regen(p.sinceCombat >= REST_AFTER)) * dt);
    this.hero.tickMeals(dt);
    this.hero.tickPotions(dt);
    this.hero.tickCharges(dt);
    if (this.hero.tickBlessings(dt)) this.note({ text: "A spell wears off", color: "#b9a4ff" });
    for (const n of this.members) {
      n.kit?.tickCharges(dt);
      n.kit?.tickPotions(dt);
      n.kit?.regainMe(dt, n.c.sinceCombat < REST_AFTER);
      if (n.kit?.tickBlessings(dt)) this.redress(n.c);
      for (const id of Object.keys(n.spellWait ?? {}) as SpellId[]) n.spellWait![id] = Math.max(0, n.spellWait![id]! - dt);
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
    this.updateTentacles(dt);
    this.washIn();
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

  /** In a conversation, or with a shop or gift window open: the world waits. */
  private paused(): boolean {
    return !!this.talking || this.shopWindow.open || this.giftWindow.open;
  }

  private handleGlobalKeys(): void {
    const inp = this.input;
    // While the menu is open, only Esc (back a page, or close) reaches the game.
    if (this.menu.open) {
      if (inp.hit("Escape")) this.menu.back();
      return;
    }
    // At the desk, only Esc does.
    if (this.desk.open) {
      if (inp.hit("Escape")) this.closeDesk();
      return;
    }
    if (this.workshop.open) {
      if (inp.hit("Escape")) this.closeWorkshop();
      return;
    }
    // While the book is open: Esc or the open tab's key shuts it, another tab's key turns to
    // that tab. Nothing else happens.
    const keyed = BOOK_TABS.find((t) => inp.hit(...t.keys))?.id;
    if (this.book.open) {
      if (inp.hit("Escape")) this.closeBook();
      else if (keyed) {
        if (keyed === this.book.tab) this.closeBook();
        else this.openBook(keyed, keyed === "person" ? "bag" : undefined);
      }
      return;
    }
    if (keyed) this.openBook(keyed, keyed === "person" ? "bag" : undefined);
    if (this.book.open) return;
    if (inp.wheel) {
      this.zoomIndex = Math.max(0, Math.min(ZOOMS.length - 1, this.zoomIndex - Math.sign(inp.wheel)));
    }
    if (inp.hit("Equal", "NumpadAdd")) this.zoomIndex = Math.min(ZOOMS.length - 1, this.zoomIndex + 1);
    if (inp.hit("Minus", "NumpadSubtract")) this.zoomIndex = Math.max(0, this.zoomIndex - 1);
    if (inp.hit("KeyG")) this.debug = !this.debug;
    if (import.meta.env.DEV && inp.hit("F9")) void this.revealAlmanac();
    if (import.meta.env.DEV && inp.hit("F4")) void this.callStrangers();
    if (import.meta.env.DEV && inp.hit("F8")) {
      const game = this;
      this.giveWindow ??= new GiveWindow({ get hero() { return game.hero; }, note: (n) => this.note(n), changed: () => this.syncHero() });
      this.giveWindow.toggle();
    }
    if (import.meta.env.DEV && inp.hit("F2")) {
      if (inp.down("ShiftLeft", "ShiftRight")) this.trades.forceSlide();
      else this.showGround = !this.showGround;
    }
    if (import.meta.env.DEV && inp.hit("F7")) {
      this.note({ text: makeCompany(this.people, this.staff, this.rng) });
      this.living.resetDays();
    }
    if (import.meta.env.DEV && inp.hit("F10")) {
      // "12", or "12 345" for a floor of a seed (npm run sewers names them).
      const [level, seed] = (window.prompt("Sewer level (and seed)") ?? "").split(/\D+/).map(Number);
      if (level) this.sewers.jump(level, seed || undefined);
    }
    if (inp.hit("KeyH")) this.showHelp = !this.showHelp;
    if (inp.hit("Escape")) {
      // Esc puts away a spell waiting for its target, ends a conversation or closes a trade
      // window first, else opens the menu.
      if (this.aiming) this.aiming = null;
      else if (this.placing) this.cancelPlacing();
      else if (this.furnishing) this.furnishing = false;
      else if (this.shopWindow.open) this.closeShop();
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
    // A melee swing out of a run carries the player on through it; a bow is loosed standing.
    p.momentum = this.shooter || this.trades.work ? 0 : 1;
    this.hovered = this.pick(inp.mouseX, inp.mouseY);

    if (!p.alive && p.mount) this.dismount();  // thrown: the horse stands there
    if (!p.alive) {
      if (inp.hit("KeyR") && p.deadTime > 1) this.riseAgain();
      return;
    }

    p.wantRun = !inp.down("ShiftLeft", "ShiftRight");
    if (inp.hit("KeyC")) p.crouched = !p.crouched;
    if (inp.hit("KeyF", "Tab")) p.toggleWeapon();
    if (inp.hit("KeyQ")) {
      const name = this.hotbar.cycle();
      this.note({ text: name ? `${name} in hand` : "Nothing ready to hold: put weapons or spells in Equip, under your gear (E)", color: "#e8e0c8" });
    }
    if (inp.hit("KeyX") && p.mount) this.dismount();
    if (inp.hit("KeyB")) {
      this.cancelPlacing();
      if (this.furnishing) this.furnishing = false;
      else this.furnish();
    }
    // On horseback there is no fighting: get down first.
    if (p.mount && this.attackTarget) {
      this.attackTarget = null;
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
    this.hoveredDesk = usable && !this.hovered && (this.isDesk(usable) || usable.fixture) ? usable : null;
    this.hoveredPile = this.hovered ? null : this.pickPile(inp.mouseX, inp.mouseY);
    const door = this.hovered || this.hoveredPile || usable ? null : this.pickDoor(inp.mouseX, inp.mouseY);
    const job = this.hovered || this.hoveredPile || door ? null : this.trades.jobAt(inp.mouseX, inp.mouseY);
    this.hoveredRock = this.hovered || this.hoveredPile || door || usable ? null : this.trades.pickRock(inp.mouseX, inp.mouseY);
    this.canvas.style.cursor = (usable && !this.hovered) || talker || this.hoveredPile || door || (job && typeof job !== "string") ? "pointer" : "";

    // The hotbar's keys (in a conversation, or with a shop or gift window open, the numbers
    // are answers instead).
    if (!this.talking && !this.shopWindow.open && !this.giftWindow.open) {
      for (let i = 0; i < HOTBAR_SIZE; i++) if (inp.hit(`Digit${i + 1}`, `Numpad${i + 1}`)) this.useHotbar(i, true);
    }
    // A spell held ready: a left click casts it there and keeps it ready for the next, a right
    // click puts it away. Either way the click does nothing else.
    if (this.aiming && (this.talking || this.shopWindow.open || this.giftWindow.open)) this.aiming = null;
    if (this.aiming) {
      this.canvas.style.cursor = "crosshair";
      const click = inp.clicks[0];
      if (click) {
        const aim = this.aiming;
        inp.clicks = [];
        if (click.button === 0) {
          this.castSpell(aim.spell, this.mouseToWorld(click.x, click.y), this.pick(click.x, click.y), aim.index, aim.item);
          this.mouseHeld = true;  // holding the button on must not walk the player there
        } else this.aiming = null;
      }
    }
    // Setting something down: a left click puts it there (walking up first), a right click
    // puts it back; R turns a chest or a fixture.
    if (this.placing && (this.talking || this.book.open || !p.alive || p.mount)) this.cancelPlacing();
    if (this.placing) {
      this.canvas.style.cursor = "crosshair";
      const pl = this.placing;
      if (pl.kind === "prop" && inp.hit("KeyR")) {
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

    // Moving the furniture: a left click picks up what is under the pointer (or walks, with nothing there), a right
    // click ends it.
    if (this.furnishing && (this.talking || this.book.open)) this.furnishing = false;
    this.hoveredPiece = this.furnishing && !this.placing ? this.pickPiece(inp.mouseX, inp.mouseY) : null;
    if (this.furnishing && !this.placing) {
      this.hoveredDesk = null;
      this.canvas.style.cursor = this.hoveredPiece ? "grab" : "";
      const click = inp.clicks[0];
      const piece = click && this.pickPiece(click.x, click.y);
      if (click && (piece || click.button !== 0)) {
        inp.clicks = [];
        this.mouseHeld = true;
        if (click.button !== 0) this.furnishing = false;
        else if (piece!.fixture && this.people.furnaces[piece!.id!]) this.note({ text: "There is something in it", color: "#ff7a64" });
        else {
          this.playerPath = null;
          this.startPlacing(piece!);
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
    if (this.trades.pendingWork && this.trades.inReach(this.trades.pendingWork)) {
      const job = this.trades.pendingWork;
      this.trades.pendingWork = null;
      this.playerPath = null;
      this.trades.startWork(job);
    }
    // At work, the player stays put; moving, a click or an attack stops it, then does what it
    // would have. Fishing, Space or a left click on the water (or by the float) strikes; with a
    // fish at the bait (nibbling or taken), a left click anywhere does.
    if (this.trades.work) {
      const moved = inp.down("KeyD", "ArrowRight", "KeyA", "ArrowLeft", "KeyS", "ArrowDown", "KeyW", "ArrowUp");
      const job = this.trades.work;
      if (!moved && job.kind === "fish" && job.cast) {
        const biting = job.cast.phase !== "wait";
        const strikes = (c: { button: number; x: number; y: number }) => c.button === 0 && (biting || this.trades.strikesLine(job, c.x, c.y));
        const click = inp.clicks.find(strikes);
        if (click || inp.hit("Space", "KeyJ")) {
          inp.clicks = inp.clicks.filter((c) => !strikes(c));
          this.trades.strike(job, click && this.trades.castSpot(click.x, click.y));
          if (!this.trades.work) return;  // the bag is full: fishing stopped, and the key is spent
        }
      }
      if (moved || inp.clicks.length || inp.hit("KeyF", "Tab") || (this.trades.work?.kind !== "fish" && inp.hit("Space", "KeyJ"))) this.trades.stopWork();
      else {
        this.trades.updateWork(dt);
        return;
      }
    }

    for (const click of inp.clicks) {
      const w = this.mouseToWorld(click.x, click.y);
      this.blowTaken = false;
      if (click.button === 0) {
        // A left click attacks enemies only; on a peaceful animal it walks there, and on a
        // party member it talks or walks (a right click attacks anything).
        const picked = this.pick(click.x, click.y);
        const target = picked && picked.faction !== "neutral" && picked.faction !== "player" ? picked : null;
        const person = picked && !target ? this.npcOf(picked) : null;
        const pile = target || person?.who ? null : this.pickPile(click.x, click.y);
        const use = target || pile ? null : this.pickUsable(click.x, click.y);
        const door = target || person?.who || use || pile ? null : this.pickDoor(click.x, click.y);
        const job = target || person?.who || use || pile || door ? null : this.trades.jobAt(click.x, click.y);
        this.pendingUse = null;
        this.pendingPickup = null;
        this.trades.pendingWork = null;
        this.talkTarget = null;
        // With a bow (or a charged staff or wand) in hand, a click on a bird on the wing shoots it:
        // there is no walking up to it.
        if (picked?.flying && !target && this.shooter && !p.mount) {
          this.mountTarget = null;
          this.attackTarget = null;
          this.playerPath = null;
          this.swingAtPointer(click.x, click.y);
          this.mouseHeld = true;  // holding the button on must not walk the player there
          continue;
        }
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
            this.moveTo(this.world.nearestClear(pile.pos, p.radius), true);
          }
        } else if (typeof job === "string") {
          this.attackTarget = null;
          this.floaters.push({ pos: { ...p.pos }, text: job, color: "#e8e0c8", t: 0, big: false });
        } else if (job) {
          this.attackTarget = null;
          if (this.trades.inReach(job)) this.trades.startWork(job);
          else {
            this.trades.pendingWork = job;
            this.moveTo(this.trades.workStand(job), true);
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
            this.moveTo(this.world.nearestClear(use.pos, p.radius), true);
          }
        } else if (target) {
          this.attackTarget = target;
          this.playerPath = null;
          this.repath = 0;
        } else if (door) {
          // A door: walk onto its door point and through (even the one just come in by).
          this.attackTarget = null;
          this.doorLock = false;
          this.moveTo(this.world.nearestClear({ x: door.x, y: door.y }, p.radius), true);
        } else {
          this.attackTarget = null;
          this.moveTo(w, true);
          this.holdMoveTimer = 0.25;
        }
      } else if (click.button === 2) {
        // A right click swings toward the pointer (at anything under it, animals too), or
        // shoots at it with a bow; held, they keep on. It never sets the player moving: on
        // the way somewhere they swing in their stride, but stop to shoot.
        const errand = this.attackTarget || this.talkTarget || this.mountTarget || this.pendingUse || this.pendingPickup || this.trades.pendingWork;
        this.pendingUse = null;
        this.pendingPickup = null;
        this.trades.pendingWork = null;
        this.talkTarget = null;
        this.mountTarget = null;
        // (A path after a foe or to a person ends with the errand.)
        if (this.shooter || errand) this.playerPath = null;
        this.attackTarget = null;
        this.rightHeld = true;
        this.swingAtPointer(click.x, click.y);
      }
    }
    // Right button held after a right click: swing (or shoot) again toward the pointer as each
    // blow ends.
    if (!inp.mouseDown[2]) this.rightHeld = false;
    else if (this.rightHeld && !p.isAttacking && !this.attackTarget && !(this.shooter && this.playerPath)) this.swingAtPointer(inp.mouseX, inp.mouseY, true);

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
      // On the way somewhere, a swing doesn't stop the player; a shot, or giving up a foe, does.
      if (this.shooter || this.attackTarget) this.playerPath = null;
      this.attackTarget = null;
      // A bow is aimed by hand: it shoots toward the mouse pointer (a spell in hand is cast there).
      if (this.hero.heldSpell) this.swingAtPointer(inp.mouseX, inp.mouseY);
      else if (this.hero.shoots) {
        const { at: m, mark } = this.aimAt(inp.mouseX, inp.mouseY);
        const aim = { x: m.x - p.pos.x, y: m.y - p.pos.y };
        this.strike(Math.hypot(aim.x, aim.y) > 1e-3 ? aim : p.aimDir, mark);
      } else this.strike(this.autoAim(), null);
    }

    if (kx || ky) {
      // Keyboard always wins over click-to-move.
      this.playerPath = null;
      this.attackTarget = null;
      this.talkTarget = null;
      this.mountTarget = null;
      this.pendingPlace = null;
      p.moveDir = compassDirToWorld(kx, ky);
    } else if (this.attackTarget) {
      const t = this.attackTarget;
      if (!t.alive || this.under(t)) {
        this.attackTarget = null;
      } else {
        const dx = t.pos.x - p.pos.x;
        const dy = t.pos.y - p.pos.y;
        // A spell in hand is cast from as far as it reaches (as a bow shoots from its range).
        const spell = this.hero.heldSpell;
        const fx = spell ? SPELLS[spell].effect : null;
        const reach = (fx ? ("range" in fx ? fx.range : SPELL_REACH) : p.attack.range) + p.radius + t.radius;
        if (Math.hypot(dx, dy) <= reach * 0.9) {
          // One click = one swing (or shot); hold to keep swinging. The button is still down
          // as the first blow starts, so a click let go of after it is not another.
          const held = inp.mouseDown[0] || inp.mouseDown[2];
          if (this.blowTaken && !held) this.attackTarget = null;
          else if (spell) {
            const why = this.castBlock(spell);
            if (!why) {
              this.castSpell(spell, { ...t.pos }, t, null);
              this.blowTaken = true;
              this.playerPath = null;
              if (!held) this.attackTarget = null;
            } else if (!this.blowTaken) {
              this.note({ text: why, color: "#c9b994" });
              this.attackTarget = null;
            }
          } else if (!p.isAttacking && this.strike({ x: dx, y: dy }, t)) {
            this.blowTaken = true;
            this.playerPath = null;  // come up to the foe: no running on into it
            if (!held) this.attackTarget = null;
          }
        } else {
          this.repath -= dt;
          if (this.repath <= 0 || !this.playerPath) {
            this.repath = 0.3;
            this.playerPath = this.world.lineClear(p.pos, t.pos, p.radius)
              ? [{ ...t.pos }]
              : this.world.findPath(p.pos, t.pos, p.radius);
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
        this.playerPath = this.world.lineClear(p.pos, t.pos, p.radius) ? [{ ...t.pos }] : this.world.findPath(p.pos, t.pos, p.radius);
      }
      this.followPlayerPath();
    } else if (this.talkTarget) {
      const t = this.talkTarget.c;
      this.repath -= dt;
      if (this.repath <= 0 || !this.playerPath) {
        this.repath = 0.3;
        // No way round to them (shut in behind a counter): straight at them, up to the
        // counter, which is near enough to talk across.
        this.playerPath = this.world.lineClear(p.pos, t.pos, p.radius) ? [{ ...t.pos }] : this.world.findPath(p.pos, t.pos, p.radius) ?? [{ ...t.pos }];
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

  /** A region's doors that light up at night: a building's (not a cave mouth's). */
  private litDoorsOf(region: Region): { x: number; y: number; door: Door }[] {
    let lit = this.litDoors.get(region);
    if (!lit) {
      const buildings = region.standing.filter((p) => p.asset.meta.structure);
      lit = region.data.interior ? [] : region.doors
        .filter((d) => buildings.some((b) => {
          const [fw, fh] = b.asset.meta.structure!.footprint;
          return Math.hypot(d.x - b.pos.x, d.y - b.pos.y) < Math.max(fw, fh) / 2 + 1.5;
        }))
        .map((d) => ({ x: d.x - d.inX * 0.4, y: d.y - d.inY * 0.4, door: d }));
      this.litDoors.set(region, lit);
    }
    return lit;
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
      staff: this.staff,
      doing: (id) => {
        const stop = personOf(id) ? stopNow(personOf(id), this.people.clock) : null;
        return stop ? doingAt(stop) : null;
      },
      lost: (q) => !!lostTo(q, this.people),
      unveil: (maps) => this.islandMap.unveil(maps),
      unveiled: (maps) => this.islandMap.unveiled(maps),
      kith: (id) => kith(id).map((k) => ({ id: k, def: PEOPLE[k] })).filter((k) => likingPays(k.def)),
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
   * A member whose wage has fallen due (party.ts) comes to the player and starts the
   * conversation: once no foe is near, nothing else is open, and they are at the player's side.
   * The player stops what they were doing. They start at their `dues` node (`dues_last` for a
   * last warning, a day's wage being late); someone without one only says so.
   */
  private memberWantsWord(): void {
    const wants = this.party.wantWord();
    const p = this.player;
    if (!wants.length || !p.alive || this.talking || this.talkTarget || this.shopWindow.open || this.giftWindow.open || this.sleep || this.transition) return;
    if (p.sinceCombat < 5 || this.foes().some((f) => this.dist(f, p) < 15)) return;
    // Whoever is up, not fighting, and has caught up (they follow a step or two behind).
    const npc = wants.map((w) => this.memberNpc(w.id))
      .find((n) => n?.c.alive && listens(n.brain) && n.brain.calm && this.dist(n.c, p) <= 4);
    const m = npc && this.party.member(npc.who!.id);
    if (!m) return;
    const nodes = npc.who!.def.talk.nodes;
    const node = this.party.late(m.id) > 0 && nodes.dues_last ? "dues_last" : "dues";
    this.party.spoke(m.id);
    if (!nodes[node]) {
      this.party.bark(m.id, "unpaid", { owed: coinText(m.owed) });
      return;
    }
    this.playerPath = null;
    this.attackTarget = null;
    this.aiming = null;
    if (this.trades.work) this.trades.stopWork();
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
    if (t.talk.fitting) {
      // They let the player see to their gear: the bag opens, with it beside.
      const { id } = t.talk;
      this.endTalk();
      this.openBook("person", "bag");
      this.trading = this.book.open ? id : null;
      return;
    }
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
    if (!t || t.talk.ended || !giftsLeft(t.talk) || this.shopWindow.open) return;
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

  endTalk(): void {
    const t = this.talking;
    this.shopWindow.hide();
    this.giftWindow.hide();
    if (!t) return;
    this.talking = null;
    // Walked off from someone who came to talk about money, without an answer: they mind, and
    // will ask again.
    if (t.from && !t.talk.ended && t.talk.node === t.from && this.party.has(t.npc.who!.id)) {
      this.party.brushedOff(t.npc.who!.id);
    }
    t.talk.end();
    this.people.journal.endTalk();
    if (listens(t.npc.brain)) t.npc.brain.listening = null;
    this.dialogue.hide();
  }

  /** The player has struck someone who talks: they, and those who saw, think less of the
   *  player, and word gets round; killing one sets everyone on the map against them. A second
   *  blow, a hard one or a death brings the town down on them (uproar.ts); blows in that fight
   *  cost less, and only with the one struck. */
  private uproarFoe(c: Character): boolean {
    const n = this.npcOf(c);
    return !!n && this.uproar.armed(n);
  }

  private wrongPerson(c: Character, dmg: number): void {
    const victim = this.npcOf(c);
    if (!victim?.who) return;
    const people = this.people;
    const armed = this.uproar.armed(victim);
    people.sway(people.memory(victim.who.id, victim.who.def), armed ? TOWN_WRATH.armedHit : HIT_OPINION);
    if (!people.world.includes("villager_hurt")) people.world.push("villager_hurt");
    const killed = !c.alive;
    if (killed) {
      people.memory(victim.who.id, victim.who.def).dead = true;
      this.failQuests();
      if (!people.world.includes("villager_killed")) people.world.push("villager_killed");
    }
    for (const n of this.npcs) {
      if (n === victim || !n.who || !n.c.alive) continue;
      const near = Math.hypot(n.c.pos.x - c.pos.x, n.c.pos.y - c.pos.y) < WITNESS;
      if (killed) people.sway(people.memory(n.who.id, n.who.def), KILL_OPINION);
      else if (near && !armed) people.sway(people.memory(n.who.id, n.who.def), WITNESS_OPINION);
    }
    this.uproar.struck(victim, dmg);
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
      if (!this.world.lineClear(n.c.pos, c.pos, 0.05)) continue;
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
    const size = this.region.size;
    if (!this.world.onGround(w.x, w.y)) {
      // Past placed ground (the sea past the world's rim): to the edge of this map.
      const l = this.region.toLocal(w);
      w = this.region.toWorld({ x: Math.min(size - 0.5, Math.max(0.5, l.x)), y: Math.min(size - 0.5, Math.max(0.5, l.y)) });
    }
    if (this.world.lineClear(p.pos, w, p.radius)) this.playerPath = [w];
    else {
      // Round whatever is in the way; but a way round far longer than the straight line (the
      // far side of a river with no bridge near, the inside of a walled yard) is not taken.
      const path = this.world.findPath(p.pos, w, p.radius);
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
    // Sorted along x, each body is tried only against those within two of the widest radii
    // of it on x (every live map's creatures are here, and trying every pair grew with their
    // square). The pushes move bodies by a little, so the order taken at the start serves.
    const cs = this.characters.filter((c) => c.alive && !c.flying && !this.asleep(c) && !this.seated(c));
    const radii = new Map<Character, number>();
    let widest = 0;
    for (const c of cs) {
      const r = c.radius;
      radii.set(c, r);
      widest = Math.max(widest, r);
    }
    cs.sort((a, b) => a.pos.x - b.pos.x);
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i];
      const ra = radii.get(a)!;
      for (let j = i + 1; j < cs.length; j++) {
        const b = cs[j];
        let dx = b.pos.x - a.pos.x;
        if (dx > ra + widest + 0.1) break;
        let dy = b.pos.y - a.pos.y;
        if (Math.abs(dy) >= ra + widest) continue;
        let d = Math.hypot(dx, dy);
        const min = ra + radii.get(b)!;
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



  // ------------------------------------------------------------ transforms

  get scale(): number {
    return ZOOMS[this.zoomIndex] * this.dpr;
  }

  /**
   * Camera position in zoom-1 screen space, snapped so pixels stay crisp: the world's own pixels
   * fall on whole canvas pixels (whatever the canvas's size, odd or even), so the ground moves as
   * one piece. It keeps a whole number of pixels behind the player, who is what it follows:
   * snapped apart from them, they would tremble by a pixel as they walk.
   */
  camScreen(): Vec2 {
    const s = worldToScreen(this.cam.x, this.cam.y);
    const sc = this.scale;
    const lead = this.player ? worldToScreen(this.player.pos.x, this.player.pos.y) : s;
    // The distance holds until it has clearly changed, so an uneven frame does not nudge it.
    const hold = (was: number, now: number) => (Math.abs(now - was) > 0.8 ? Math.round(now) : was);
    this.camLag.x = hold(this.camLag.x, (lead.x - s.x) * sc);
    this.camLag.y = hold(this.camLag.y, (lead.y - s.y) * sc);
    const snap = (at: number, lag: number, size: number) => (Math.round(at * sc) - lag + (size % 2) / 2) / sc;
    let x = snap(lead.x, this.camLag.x, this.canvas.width);
    let y = snap(lead.y, this.camLag.y, this.canvas.height);
    if (this.shake > 0) {
      const m = this.shake * 10;
      x += Math.round((Math.random() - 0.5) * m);
      y += Math.round((Math.random() - 0.5) * m);
    }
    return { x, y };
  }

  toCanvas(wx: number, wy: number, cam: Vec2): Vec2 {
    const s = worldToScreen(wx, wy);
    return {
      x: (s.x - cam.x) * this.scale + this.canvas.width / 2,
      y: (s.y - cam.y) * this.scale + this.canvas.height / 2,
    };
  }

  mouseToWorld(cssX: number, cssY: number): Vec2 {
    const c = this.cursorScreen(cssX, cssY);
    return screenToWorld(c.x, c.y);
  }

  /** The world screen pixel (zoom 1) under a point of the page (CSS pixels). */
  cursorScreen(cssX: number, cssY: number): Vec2 {
    const cam = this.camScreen();
    return {
      x: (cssX * this.dpr - this.canvas.width / 2) / this.scale + cam.x,
      y: (cssY * this.dpr - this.canvas.height / 2) / this.scale + cam.y,
    };
  }

  /** The front-most living NPC whose sprite is under the cursor. One in the air is found by its
   *  picture up there (and by the box over its shadow, as on the ground). */
  private pick(cssX: number, cssY: number): Character | null {
    const mx = cssX * this.dpr;
    const my = cssY * this.dpr;
    const cam = this.camScreen();
    let best: Character | null = null;
    let bestDepth = -Infinity;
    for (const n of this.npcs) {
      const c = n.c;
      if (!c.alive || c.hidden || c.lurk > 0.6) continue;
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      const [hw, h] = c.def.pickBox;
      const s = this.scale;
      const within = (left: number, top: number, right: number, bottom: number) =>
        mx >= p.x + left * s && mx <= p.x + right * s && my >= p.y + top * s && my <= p.y + bottom * s;
      let over = within(-hw, -h, hw, 8);
      if (!over && c.flying) {
        const b = c.anim.picture();
        over = within(b.left - FLYING_PICK, b.top - FLYING_PICK, b.right + FLYING_PICK, b.bottom + FLYING_PICK);
      }
      if (!over) continue;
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
    this.drawSpinReach(cam);
    this.living.drawWebs(cam);
    if (this.debug) this.drawDebug(cam);
    if (import.meta.env.DEV && this.showGround) drawGround(ctx, this.trades.rocks, this.region.id, this.people.clock, this.player.pos, (x, y) => this.toCanvas(x, y, cam));
    this.drawMarker(cam);
    this.drawPiles(cam);
    this.drawPlacing(cam);

    // Depth sort: things further "down" the screen are in front. Corpses sink
    // a little so the living are drawn over them. Only those whose sprite may reach the
    // canvas (a frame is at most CHARACTER_FRAME_MAX across): every live map's creatures are
    // about, most of them out of sight.
    const reach = CHARACTER_FRAME_MAX * s;
    const chars = this.characters
      .filter((c) => {
        if (!c.alive && c.deadTime >= CORPSE_SECS) return false;
        const p = this.toCanvas(c.pos.x, c.pos.y, cam);
        return p.x > -reach && p.x < W + reach && p.y > -reach && p.y < H + reach;
      })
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
    this.drawnProps = visible;
    for (const prop of visible) {
      if (prop.slices) for (const slice of prop.slices) items.push({ depth: slice.depth, prop, slice });
      else items.push({ depth: propDepth(prop), prop });
    }
    for (const c of chars) {
      const npc = this.asleep(c) || this.seated(c) ? this.npcOf(c) : undefined;
      const under = npc?.bed ?? npc?.seat?.prop;
      // On a chair, turned away from the viewer: its back hides theirs.
      if (under && under.asset.meta.furniture === "chair" && /^n/.test(c.anim.facing)) {
        items.push({ depth: under.pos.x + under.pos.y - 0.01, c });
        continue;
      }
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
      // (A filter is set only on the one that flashes: setting it at all costs a draw.)
      const lit = c.alive && c.invuln > 0.15 ? "brightness(2.2)" : c === this.hovered || c === this.attackTarget ? "brightness(1.3)" : null;
      if (lit) ctx.filter = lit;
      const depth = this.wadeDepth(c);
      const sunk = c.def.lurks ? c.lurk * c.def.lurks.sink : 0;
      if (c.def.deep) {
        // Its sheet is cut off at the waterline already; sunk, only a ripple shows.
        if (this.under(c)) this.drawRipple(c, p);
        else {
          if (c.alive) this.drawWadeRing(c, p);
          c.anim.draw(ctx, p.x, p.y, s);
        }
      } else if (depth > 0 || sunk > 0) {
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
        if (lit) ctx.filter = "none";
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
      if (lit) ctx.filter = "none";
    }
    ctx.globalAlpha = 1;

    this.drawSmoke(cam);
    this.drawLight(cam);
    this.drawOverheadBars(cam);
    this.trades.dust.draw(ctx, (x, y) => this.toCanvas(x, y, cam), PIXELS_PER_METER * SMOKE_UP * s, s);
    this.trades.drawWork(cam);
    this.live.drawLines(cam);
    this.drawBarks(cam);
    this.drawArrows(cam);
    this.drawTongues(cam);
    this.drawTentacles(cam);
    this.drawMagic(cam);
    this.drawAim(cam);
    if (import.meta.env.DEV && this.showGround) {
      drawGround(ctx, this.trades.rocks, this.region.id, this.people.clock, this.player.pos, (x, y) => this.toCanvas(x, y, cam), this.screenProps());
    }
    this.drawDeskName(cam);
    this.drawFurnishing(cam);
    this.drawRockName(cam);
    this.drawLoot(cam);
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
    // Every placed region's: a neighbour's trees stand past the edge.
    for (const region of this.world.regions) for (const prop of region.standing) {
      const v = prop.variant;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      const left = at.x - v.anchor[0] - cam.x;
      const top = at.y - v.anchor[1] - cam.y;
      if (left > halfW || top > halfH || left + v.w < -halfW || top + v.h < -halfH) continue;
      let target = 1;
      // A cave's walls fade too, when the player is in a passage behind them.
      const fades = prop.asset.meta.fade_behind || prop.asset.meta.furniture === "wall";
      if (fades && this.player.alive && playerDepth < propDepth(prop)) {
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
  drawProp(prop: Prop, cam: Vec2, slice?: Slice): void {
    const ctx = this.ctx;
    const s = this.scale;
    const v = prop.variant;
    const from = pictureOf(prop.asset, v);
    if (!from) return;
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
    const small = s < 1 ? this.scaled.get(from.image, from.x, from.y, v.w, v.h) : null;
    if (small) {
      // Resampled once for this zoom (see scaled.ts): drawn at about 1:1, unsmoothed.
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small.page, small.x, small.y, small.w, small.h, left, top, small.w, small.h);
      ctx.imageSmoothingEnabled = true;
    } else ctx.drawImage(from.image, from.x, from.y, v.w, v.h, left, top, v.w * s, v.h * s);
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
   *  and cave mouths outside, the ways out inside. A locked door has none. */
  private drawDoorways(cam: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    // Outside, a door point stands a step in front of the door (its in-direction points in);
    // inside, it is on the room's edge (pointing out), so the glow sits a little inside.
    const shift = this.region.data.interior ? -0.3 : 0.15;
    for (const d of this.world.regions.flatMap((r) => r.doors)) {
      if (this.locked(d)) continue;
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
    if (c.flying || c.mount || c.def.floats || !this.world.onGround(x, y) || this.world.onDeck(x, y)) return 0;
    const d = this.world.depthAt(x, y);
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

  /** Something big swimming under the water: rings spreading where it is, and a wake behind it. */
  private drawRipple(c: Character, p: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    const foam = this.landscape.ground?.ramps.foam?.[3];
    const v = Math.hypot(c.glide.x, c.glide.y);
    const base = ctx.globalAlpha;
    // A darker shape in the water under it.
    ctx.fillStyle = "#10201f";
    ctx.globalAlpha = base * 0.3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, c.radius * HALF_W * s * 1.3, c.radius * HALF_W * s * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = foam ? `rgb(${foam[0]},${foam[1]},${foam[2]})` : "#c8f0e8";
    ctx.lineWidth = 2 * s;
    const rings = v > 0.2 ? 3 : 2;
    for (let i = 0; i < rings; i++) {
      const k = (this.time * (v > 0.2 ? 0.7 : 0.3) + i / rings) % 1;
      const rx = c.radius * HALF_W * s * (0.4 + 1.5 * k);
      ctx.globalAlpha = base * (1 - k) * (v > 0.2 ? 1 : 0.7);
      ctx.beginPath();
      ctx.ellipse(Math.round(p.x), Math.round(p.y), rx, rx / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (v > 0.2) {
      // The wake: two lines trailing off to either side.
      const a = worldToScreen(c.glide.x / v, c.glide.y / v);
      ctx.globalAlpha = base * 0.75;
      for (const side of [-1, 1]) {
        const back = worldToScreen(-c.glide.x / v - (side * 0.45 * c.glide.y) / v, -c.glide.y / v + (side * 0.45 * c.glide.x) / v);
        ctx.beginPath();
        ctx.moveTo(p.x + a.x * s * 0.8, p.y + a.y * s * 0.8);
        ctx.lineTo(p.x + back.x * s * 2.2, p.y + back.y * s * 2.2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = base;
  }

  /** Which of a chunk's water spots lie under (or right by) a bridge or dock, whose deck is
   *  painted over the water they were recorded on; worked out once per chunk. */
  private spotsUnderDecks(spots: Float32Array): Uint8Array {
    let hidden = this.deckSpots.get(spots);
    if (hidden) return hidden;
    hidden = new Uint8Array(Math.ceil(spots.length / SPOT_STRIDE));
    for (let k = 0; k < spots.length; k += SPOT_STRIDE) {
      const at = screenToWorld(spots[k], spots[k + 1]);
      const region = this.world.regionAt(at.x, at.y) ?? this.region;
      const decks = region.data.decks;
      if (!decks.length) continue;
      const w = region.toLocal(at);
      if (decks.some((d) => deckDistance(d, w.x, w.y) <= DECK_SPOT_MARGIN)) hidden[k / SPOT_STRIDE] = 1;
    }
    this.deckSpots.set(spots, hidden);
    return hidden;
  }

  /**
   * Moving water, drawn over the static ground: glints, streaks drifting with a river's
   * current, and small wave crests rising and sinking on still water. Each spot's timing comes from its position,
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
        } else if (kind === WAVE) {
          // A crest a few pixels long, bowed, that lengthens as it rises and shortens as it sinks, all of
          // them carried slowly the same way by the wind.
          const phase = ((t / 4.5 + offset) % 1) / 0.7;
          if (phase > 1) continue;
          const swell = Math.sin(phase * Math.PI);
          const half = Math.round(2 + 4 * swell);
          const cx = x + (phase - 0.5) * 9 * s;
          const cy = y + (phase - 0.5) * 4.5 * s;
          for (let i = -half; i <= half; i++) {
            const out = Math.abs(i) / half;
            ctx.globalAlpha = swell * (0.5 - 0.3 * out);
            ctx.fillRect(Math.round(cx + i * s), Math.round(cy + (out > 0.5 ? s : 0)), s, s);
          }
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
    // (A spell in hand has its own aim: drawAim.)
    if (!p.alive || !p.armed || this.hero.heldSpell || this.talking || this.menu.open) return;
    const ctx = this.ctx;
    const s = this.scale;
    const shot = this.shotOf(this.hero);
    let victims: Character[];
    ctx.save();
    ctx.lineWidth = Math.max(1, s);
    if (shot) {
      const { at: m, mark } = this.aimAt(this.input.mouseX, this.input.mouseY);
      let dir = { x: m.x - p.pos.x, y: m.y - p.pos.y };
      const len = Math.hypot(dir.x, dir.y);
      dir = len > 1e-3 ? { x: dir.x / len, y: dir.y / len } : p.aimDir;
      const path = this.arrowPath(p, dir, shot.range, mark);
      victims = path.victim ? [path.victim] : [];
      const a = this.toCanvas(p.pos.x + dir.x * 0.4, p.pos.y + dir.y * 0.4, cam);
      const b = path.victim?.flying ? this.ringAt(path.victim, cam) : this.toCanvas(path.end.x, path.end.y, cam);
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
      const q = this.ringAt(c, cam);
      const rx = (c.flying ? Math.max(0.3, c.radius) : c.radius) * HALF_W * s * 1.45;
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, rx, rx / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Where the ring of whoever a shot would strike goes: at the feet, or for one in the air
   *  round it up there. */
  private ringAt(c: Character, cam: Vec2): Vec2 {
    const q = this.toCanvas(c.pos.x, c.pos.y, cam);
    if (c.flying) q.y -= this.heightOf(c) * PIXELS_PER_METER * SMOKE_UP * this.scale;
    return q;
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
      const c = this.world.nearestClear(q, 0.15);
      if (Math.hypot(c.x - q.x, c.y - q.y) > 0.01 || this.waterDepth(c) > 0) continue;
      if (this.piles.some((o) => Math.hypot(o.pos.x - c.x, o.pos.y - c.y) < 0.45) && i < 16) continue;
      pos = c;
    }
    this.hero.drop(index);
    this.piles.push({ id: stack.id, qty: stack.qty, pos: pos ?? { ...p }, at: this.people.clock });
    this.chests.save();
    return { text: `Dropped ${stack.qty > 1 ? `${stack.qty} ` : ""}${ITEMS[stack.id].name}` };
  }

  /** The piles on every placed map (only the room's indoors), with the list each is in. */
  private placedPiles(): Pile[] {
    return this.world.regions.flatMap((r) => this.chests.pilesOn(r.id));
  }

  /** Picks up a pile, on this map or across a seam, as much of it as the bag holds. */
  private pickUp(pile: Pile): void {
    const list = this.world.regions.map((r) => this.chests.pilesOn(r.id)).find((l) => l.includes(pile));
    if (!list) return;
    const n = this.hero.add(pile.id, pile.qty);
    if (n) this.note({ text: counted(pile.id, n), color: "#ecd27a" });
    pile.qty -= n;
    if (pile.qty <= 0) list.splice(list.indexOf(pile), 1);
    else this.note({ text: "Bag is full", color: "#ff7a64" });
    this.chests.save();
    if (n) this.syncHero();
  }

  // ------------------------------------------------------------ setting things down

  /** Starts setting a bag square down where the player chooses ("Set it down" in the bag's menu): the
   *  book shuts and the pointer shows where it would go. */
  placeItem(index: number): Note | null {
    const st = this.hero.bag[index];
    if (!st) return null;
    if (this.player.mount) return { text: "Get down first" };
    const fixture = ITEMS[st.id].fixture;
    if (fixture && !this.people.company.at(this.region.id)) return { text: "It can only be set up in a building of your own" };
    this.cancelPlacing();
    this.closeBook();
    if (fixture) {
      const prop = newProp(this.landscape, fixture.asset, this.player.pos, 0, this.region.id);
      if (!prop) return { text: "It won't go together" };
      prop.fixture = st.id;
      this.startPlacing(prop, st.id);
      return null;
    }
    this.placing = { kind: "item", index, id: st.id };
    this.note({ text: `Click where to set down the ${ITEMS[st.id].name.toLowerCase()} · right-click to keep it`, color: "#e8e0c8" });
    return null;
  }

  /** Can the player move this chest? Only in a building they own. */
  movable(prop: Prop): boolean {
    return isChest(prop) && !!this.people.company.at(this.regionOfProp(prop).id);
  }

  /** Starts moving the open chest (one of the player's own): it shuts, and is lifted until it
   *  is set down again. */
  private moveChest(): void {
    const open = this.openChest;
    if (!open || !this.movable(open.prop)) return;
    const prop = open.prop;
    this.cancelPlacing();
    this.closeBook();
    this.startPlacing(prop);
  }

  /** Something to stand on the floor, in the player's hands until they click where it goes: a fixture out of the bag
   *  (`item`), or a chest or fixture lifted from where it stands. */
  private startPlacing(prop: Prop, item?: string): void {
    if (!item) lift(this.region, prop);
    const name = this.pieceName(prop).toLowerCase();
    const turns = prop.piece?.stands !== "wall" && yawsOf(prop).length > 1;
    this.placing = { kind: "prop", prop, yaw: prop.variant.yaw, name, item };
    const how = `Click where the ${name} goes${turns ? " · R turns it" : ""} · right-click to ${item ? "keep" : "leave"} it`;
    this.placing.how = how;
    if (!this.furnishing) this.note({ text: how, color: "#e8e0c8" });  // (there it is along the top)
  }

  /** What a piece of furniture or a fixture is called. */
  private pieceName(prop: Prop): string {
    return prop.fixture ? ITEMS[prop.fixture].name : prop.asset.meta.name;
  }

  /** Begins moving the furniture about, in a building of the player's. */
  private furnish(): void {
    if (!this.people.company.at(this.region.id)) return this.note({ text: "You can only move the furniture of a building of your own", color: "#e8e0c8" });
    this.breakOff();
    this.shutChest();
    this.furnishing = true;
  }

  /** The piece of furniture (or fixture) under the pointer: the front-most, a rug only where nothing stands on it. */
  private pickPiece(cssX: number, cssY: number): Prop | null {
    const { x: sx, y: sy } = this.cursorScreen(cssX, cssY);
    const rank = (p: Prop) => (p.asset.meta.decor ? -1e6 : 0) + propDepth(p);
    let best: Prop | null = null;
    for (const p of this.region.props) {
      if (!p.piece && !p.fixture) continue;
      const at = worldToScreen(p.pos.x, p.pos.y);
      if (opaqueAt(p.asset, p.variant, sx - at.x, sy - at.y) && (!best || rank(p) > rank(best))) best = p;
    }
    return best;
  }

  /** Starts moving the fixture being worked at. */
  private moveFixture(): Note | null {
    const prop = this.workshop.at;
    if (!prop) return null;
    if (this.people.furnaces[prop.id!]) return { text: "There is something in it" };
    this.cancelPlacing();
    this.closeWorkshop();
    this.startPlacing(prop);
    return null;
  }

  /** Takes the fixture being worked at down, into the bag. */
  private takeDown(): Note | null {
    const prop = this.workshop.at;
    if (!prop) return null;
    if (this.people.furnaces[prop.id!]) return { text: "There is something in it" };
    if (!this.hero.add(prop.fixture!)) return { text: "Bag is full" };
    this.closeWorkshop();
    lift(this.region, prop);
    this.unset(prop);
    this.chests.save();
    this.syncHero();
    this.saveHero();
    this.note({ text: `${ITEMS[prop.fixture!].name} taken down`, color: "#e8e0c8" });
    return null;
  }

  /** A fixture (lifted) stands in the player's room no more. */
  private unset(prop: Prop): void {
    this.region.props = this.region.props.filter((p) => p !== prop);
    this.region.standing = this.region.standing.filter((p) => p !== prop);
    this.terrain.forget(prop);
    this.chests.takeDown(this.region.id, prop.id!);
  }

  /** Puts back what was being set down: a chest or a fixture stands where it was. */
  private cancelPlacing(): void {
    const pl = this.placing;
    this.placing = null;
    this.pendingPlace = null;
    if (pl?.kind === "prop" && this.region.props.includes(pl.prop)) setDown(this.region, pl.prop, pl.prop.pos);
  }

  /** Whether the thing being set down could go at a spot. */
  private placeFits(at: Vec2, yaw?: number): boolean {
    const pl = this.placing;
    if (!pl || !this.world.contains(at.x, at.y) || this.waterDepth(at) > 0) return false;
    return pl.kind === "item" ? this.world.isClear(at.x, at.y, 0.12) : this.propFits(pl.prop, at, yaw ?? pl.yaw);
  }

  /** Where what is being set down would go for a point: there; for a piece that stands against a wall, along the wall; and
   *  for anything too near something else, the nearest place it fits, if that is near enough. */
  private placeFor(point: Vec2): { at: Vec2; yaw: number } {
    const pl = this.placing;
    if (pl?.kind !== "prop") return { at: point, yaw: 0 };
    const want = standAt(pl.prop, this.region, point, pl.yaw);
    if (this.placeFits(want.at, want.yaw)) return want;
    const { house } = pl.prop.piece ?? {};
    if (house && house.yaw === want.yaw && Math.hypot(house.at.x - want.at.x, house.at.y - want.at.y) < PLACE_NUDGE && this.placeFits(house.at, house.yaw)) return { at: { ...house.at }, yaw: house.yaw };
    for (let r = 0.08; r < PLACE_NUDGE; r += 0.08) {
      for (let a = 0; a < 16; a++) {
        const near = { x: point.x + Math.cos((a * Math.PI) / 8) * r, y: point.y + Math.sin((a * Math.PI) / 8) * r };
        const to = standAt(pl.prop, this.region, near, pl.yaw);
        if (this.placeFits(to.at, to.yaw)) return to;
      }
    }
    return want;
  }

  /** Whether a piece of furniture or a fixture could stand at a spot: clear under its whole box, off the player, and
   *  not in a doorway or on a stairhead. A rug need only lie within the room; what hangs, clear of what else is on
   *  the wall. */
  private propFits(prop: Prop, at: Vec2, yaw: number): boolean {
    const box = floorBox(prop);
    const doors = this.region.doors.map((d) => ({ x: d.x - d.inX * 0.6, y: d.y - d.inY * 0.6 }));  // (in: out of the room)
    if (prop.piece?.stands === "flat") {
      const l = this.region.toLocal(at);
      return [l.x, l.y].every((v) => v >= box[0] / 2 && v <= this.region.size - box[0] / 2);
    }
    if (prop.piece?.stands === "wall") {
      const along = (p: Vec2) => (yaw === 0 ? p.y : p.x);
      const onWall = (p: Prop) => (p.piece?.stands === "wall" || p.asset.meta.furniture === "hanging") && p.variant.yaw === yaw && (yaw === 0 ? p.pos.x : p.pos.y) < 1;
      // (A window the house has it close to is no bar to its going back.)
      const { house } = prop.piece;
      const back = house.yaw === yaw && Math.hypot(house.at.x - at.x, house.at.y - at.y) < 0.01;
      if (this.region.standing.some((p) => p !== prop && (p.piece || !back) && onWall(p) && Math.abs(along(p.pos) - along(at)) < (floorBox(p)[1] + box[1]) / 2 - WALL_SLACK)) return false;
      if (!prop.asset.meta.collision_box) return !doors.some((d) => (yaw === 0 ? d.x : d.y) < 1 && Math.abs(along(d) - along(at)) < box[1] / 2 + 0.5);
    }
    // (Points over the whole box, close enough together that no stool slips between them.)
    const [nu, nv] = box.map((side) => Math.max(1, Math.ceil(side / FLOOR_STEP)));
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const o = yawOffset(((2 * i) / nu - 1) * (box[0] / 2 - PLACE_SLACK), ((2 * j) / nv - 1) * (box[1] / 2 - PLACE_SLACK), yaw);
        const x = at.x + o.x;
        const y = at.y + o.y;
        if (!this.world.contains(x, y) || !this.world.isClear(x, y, 0.02)) return false;
      }
    }
    if (covers(box, at, yaw, this.player.pos, this.player.radius)) return false;
    // A fixture keeps off the spots people stand and sit at.
    if (prop.fixture && Object.values(this.region.spots).some(([x, y]) => covers(box, at, yaw, { x, y }, 0.2))) return false;
    if (doors.some((d) => covers(box, at, yaw, d, 0.45))) return false;
    // A stairhead blocks nobody, but it is a hole in the floor: nothing stands over it.
    for (const s of this.region.standing) {
      const door = s.asset.meta.doors?.[0];
      if (!door || s.blockers?.length) continue;
      const hole = [Math.abs(door.x) * 2 + 0.8, 1.1];
      for (let u = -1; u <= 1; u += 0.25) {
        for (let v = -1; v <= 1; v += 0.5) {
          const o = yawOffset((u * hole[0]) / 2, (v * hole[1]) / 2, s.variant.yaw);
          if (covers(box, at, yaw, { x: s.pos.x + o.x, y: s.pos.y + o.y }, 0)) return false;
        }
      }
    }
    return true;
  }

  /** What a piece of furniture or a fixture set down at a spot would shut off that can be walked to now: a spot people
   *  use, or a thing in the room, from the way in and from the player; or itself, if it is something to go up to. Null
   *  if nothing. */
  private shutsOff(prop: Prop, at: Vec2, yaw: number): string | null {
    if (prop.piece && prop.piece.stands !== "floor" && !prop.asset.meta.collision_box) return null;  // a rug, a hanging
    const region = this.region;
    // (A door's `in` leads out of the room.)
    const inside = (d: { x: number; y: number; inX: number; inY: number }) => ({ x: d.x - d.inX * 0.7, y: d.y - d.inY * 0.7 });
    const door = region.doors[0];
    const from = door ? this.world.nearestClear(inside(door), 0.25) : { ...this.player.pos };
    const used = (p: Prop) => p.fixture || isChest(p) || isBed(p) || this.isDesk(p);
    const nameOf = (p: Prop) => (p.fixture ? `the ${ITEMS[p.fixture].name.toLowerCase()}` : isChest(p) ? "the chest" : isBed(p) ? "a bed" : "the desk");
    // A thing is got to as a click on it is walked to: near enough to use (USE_REACH).
    const mine = new Set((prop.piece?.holds ?? []).map((h) => h.spot));
    const ends: { what: string; at: Vec2; thing?: true }[] = [
      { what: "you", at: this.player.pos },
      ...region.doors.slice(1).map((d) => ({ what: "a door", at: inside(d) })),
      ...region.standing.filter((p) => p !== prop && used(p)).map((p) => ({ what: nameOf(p), at: p.pos, thing: true as const })),
      ...Object.entries(region.spots).filter(([k]) => !mine.has(k)).map(([, [x, y]]) => ({ what: "a place people use", at: { x, y } })),
    ];
    const reaches = (floor: Vec2[]) => ({ at: q, thing }: { at: Vec2; thing?: true }) => {
      const near = thing ? USE_REACH - 0.4 : 1.5;
      return floor.some((f) => Math.hypot(f.x - q.x, f.y - q.y) < near);
    };
    const could = ends.filter(reaches(this.floorFrom(from)));
    const was = { pos: { ...prop.pos }, yaw: prop.variant.yaw };
    setDown(region, prop, at, yaw);
    const reached = reaches(this.floorFrom(this.world.nearestClear(from, 0.25)));
    const own = [...(used(prop) ? [{ at, thing: true as const }] : []), ...spotsWith(prop, at, yaw).map((s) => ({ at: s.at }))];
    const lost = own.some((e) => !reached(e)) ? "itself" : could.find((e) => !reached(e))?.what;
    setDown(region, prop, was.pos, was.yaw);
    lift(region, prop);
    return lost ?? null;
  }

  /** The floor of the player's room that can be walked to from a point, as points FLOOR_STEP apart. */
  private floorFrom(from: Vec2): Vec2[] {
    const seen = new Set(["0,0"]);
    const out = [from];
    const cells = [[0, 0]];
    while (cells.length) {
      const [i, j] = cells.pop()!;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const q = { x: from.x + a * FLOOR_STEP, y: from.y + b * FLOOR_STEP };
        if (seen.has(`${a},${b}`) || !this.region.holds(q.x, q.y)) continue;
        seen.add(`${a},${b}`);
        if (!this.world.isClear(q.x, q.y, 0.25)) continue;
        out.push(q);
        cells.push([a, b]);
      }
    }
    return out;
  }

  /** Somewhere in the player's room for a fixture or a chest (lifted) where it shuts nothing off: with its back to a
   *  far wall if it can be, else anywhere on the floor. */
  private roomFor(prop: Prop): { at: Vec2; yaw: number } | null {
    const { size } = this.region.data;
    const box = floorBox(prop);
    const spots: { at: Vec2; yaw: number }[] = [];
    const STEP = 0.25;
    for (const yaw of [0, 270].filter((y) => yawsOf(prop).includes(y))) {
      const o = yawOffset(box[0] / 2, box[1] / 2, yaw);
      const back = prop.piece?.off || Math.abs(yaw ? o.y : o.x) + 0.08;
      for (let k = STEP; k < size; k += STEP) spots.push({ at: this.region.at(yaw ? [k, back] : [back, k]), yaw });
    }
    if (prop.piece?.stands !== "wall") for (let y = STEP; y < size; y += STEP) for (let x = STEP; x < size; x += STEP) spots.push({ at: this.region.at([x, y]), yaw: yawsOf(prop).includes(0) ? 0 : prop.variant.yaw });
    return spots.find((s) => this.world.contains(s.at.x, s.at.y) && this.propFits(prop, s.at, s.yaw) && !this.shutsOff(prop, s.at, s.yaw)) ?? null;
  }

  /** The player has come into a room of their own that work has been done on: what they had set up where something of
   *  the house's stands now is moved, and things brought for them are set up. What there is no room for goes in the
   *  store. */
  private settleRoom(): void {
    const { company } = this.people;
    const { region } = this;
    const id = company.at(region.id);
    if (!id) return;
    const own = company.buildings[id];
    const changed = own.changed?.includes(region.id);
    const brought = BUILDINGS[id].rooms[0] === region.id ? own.brought : undefined;
    if (!changed && !brought) return;
    const stored = (item: string) => {
      company.put(id, item, 1);
      this.note({ text: `No room for the ${ITEMS[item].name.toLowerCase()}: it is in the store`, color: "#ff7a64" });
    };
    const mine = changed ? region.props.filter((p) => p.fixture || (p.piece && this.chests.movedTo(region.id, p.piece.key))) : [];
    for (const prop of mine) {
      const before = prop.variant;
      const from = { ...prop.pos };
      lift(region, prop);
      // Where it is; else, for the house's own, where the house has it; else wherever there is room.
      const stays = [{ at: from, yaw: before.yaw }, ...(prop.piece ? [prop.piece.house] : [])];
      const as = stays.find((s) => this.propFits(prop, s.at, s.yaw) && !this.shutsOff(prop, s.at, s.yaw)) ?? this.roomFor(prop);
      if (!as && prop.fixture && !this.people.furnaces[prop.id!]) {
        this.unset(prop);
        stored(prop.fixture);
        continue;
      }
      const { at, yaw } = as ?? { at: from, yaw: before.yaw };
      setDown(region, prop, at, yaw);
      if (at === from) continue;
      if (prop.fixture) this.chests.moveFixture(region.id, prop.id!, { ...at, yaw });
      else if (at === prop.piece!.house.at) this.chests.putBack(region.id, prop.piece!.key);
      else this.chests.move(region.id, prop.piece!.key, { ...at, yaw });
      this.terrain.refresh(prop, before, from);
      settleSpots(region);
    }
    if (changed) own.changed = own.changed!.filter((r) => r !== region.id);
    if (!own.changed?.length) delete own.changed;
    for (const item of brought ?? []) {
      const prop = ITEMS[item]?.fixture && newProp(this.landscape, ITEMS[item].fixture.asset, this.player.pos, 0, region.id);
      if (!prop) continue;
      prop.fixture = item;
      const as = this.roomFor(prop);
      if (!as) {
        stored(item);
        continue;
      }
      const before = prop.variant;
      const from = { ...prop.pos };
      setDown(region, prop, as.at, as.yaw);
      prop.id = this.chests.setUp(region.id, item, { ...as.at, yaw: as.yaw }).id;
      region.props.push(prop);
      region.standing.push(prop);
      this.terrain.refresh(prop, before, from);
      this.note({ text: `${ITEMS[item].name} set up`, color: "#a9c77a" });
    }
    if (brought) delete own.brought;
    this.chests.save();
    this.people.save();
  }

  /** Sets the thing down at a spot, or walks there first if it is out of reach. */
  private placeAt(point: Vec2): void {
    const pl = this.placing;
    if (!pl) return;
    const { at, yaw } = this.placeFor(point);
    if (!this.placeFits(at, yaw)) {
      this.note({ text: pl.kind === "prop" ? `The ${pl.name} won't go there` : "It won't lie there", color: "#ff7a64" });
      return;
    }
    const lost = pl.kind === "prop" ? this.shutsOff(pl.prop, at, yaw) : null;
    if (lost) {
      this.note({ text: lost === "itself" ? "Nobody could get to it there" : `There it would shut off ${lost}`, color: "#ff7a64" });
      return;
    }
    const p = this.player.pos;
    if (!this.furnishing && Math.hypot(at.x - p.x, at.y - p.y) > PLACE_REACH) {
      // Walk up to it: to the spot itself for a thing, beside it for a chest or a fixture.
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      const stand = pl.kind === "prop" ? { x: at.x + ((p.x - at.x) / d) * 1.1, y: at.y + ((p.y - at.y) / d) * 1.1 } : at;
      this.moveTo(this.world.nearestClear(stand, this.player.radius), true);
      this.pendingPlace = { ...at };
      return;
    }
    this.placing = null;
    if (pl.kind === "prop") {
      const from = { ...pl.prop.pos };
      const before = pl.prop.variant;
      const map = this.region.data.id;
      const to = { x: at.x, y: at.y, yaw };
      if (pl.item && !this.hero.remove(pl.item, 1)) return;
      setDown(this.region, pl.prop, at, yaw);
      if (pl.item) {
        pl.prop.id = this.chests.setUp(map, pl.item, to).id;
        this.region.props.push(pl.prop);
        this.region.standing.push(pl.prop);
        this.syncHero();
        this.saveHero();
      } else if (pl.prop.fixture) this.chests.moveFixture(map, pl.prop.id!, to);
      else this.chests.move(map, pl.prop.piece!.key, to);
      this.terrain.refresh(pl.prop, before, from);
      settleSpots(this.region);
      this.living.refurnished(this.region);
      this.chests.save();
      return;
    }
    // The stack, from where it is in the bag now (it may have moved since).
    const h = this.hero;
    const i = h.bag[pl.index]?.id === pl.id ? pl.index : h.bag.findIndex((st) => st?.id === pl.id);
    const st = h.bag[i];
    if (!st) return;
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
    const { at, yaw } = this.placeFor(this.pendingPlace ?? this.mouseToWorld(this.input.mouseX, this.input.mouseY));
    const ok = this.placeFits(at, yaw);
    const ctx = this.ctx;
    const s = this.scale;
    const c = this.toCanvas(at.x, at.y, cam);
    ctx.strokeStyle = ok ? "rgba(140, 230, 120, 0.85)" : "rgba(255, 110, 90, 0.85)";
    ctx.lineWidth = Math.max(1, 1.5 * s);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 22 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (pl.kind === "prop") {
      const v = pl.prop.asset.meta.variants.find((o) => o.seed === pl.prop.variant.seed && o.state === pl.prop.variant.state && o.yaw === yaw) ?? pl.prop.variant;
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
    for (const pile of this.placedPiles()) {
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
    // The piles of every map placed: those lying across a seam are seen and can be picked up.
    const all = this.placedPiles();
    if (!all.length) return;
    const ctx = this.ctx;
    const s = this.scale;
    const d = this.dpr;
    const size = PILE_SIZE * s;
    const sorted = [...all].sort((a, b) => a.pos.x + a.pos.y - (b.pos.x + b.pos.y));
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

  /** "Your desk", over the player's own desk under the pointer; or a fixture's name, and how its work goes. */
  private drawDeskName(cam: Vec2): void {
    const desk = this.hoveredDesk;
    if (!desk) return;
    const at = this.toCanvas(desk.pos.x, desk.pos.y, cam);
    this.ctx.font = `bold ${11 * this.dpr}px monospace`;
    this.ctx.textAlign = "center";
    const work = desk.fixture ? this.people.furnaces[desk.id!] : undefined;
    const left = work && work.end - this.people.clock;
    const text = desk.fixture ? `${ITEMS[desk.fixture].name}${left === undefined ? "" : left > 0 ? ` · ${hoursText(left)} to go` : " · done"}` : "Your desk";
    this.outlinedText(text, at.x, at.y - (desk.fixture ? desk.variant.anchor[1] + 2 : DESK_TALL) * this.scale, "#f3ead0");
  }

  /** While the furniture is being moved: how, along the top, and the name of the piece under the pointer. */
  private drawFurnishing(cam: Vec2): void {
    if (!this.furnishing) return;
    this.ctx.textAlign = "center";
    this.ctx.font = `bold ${13 * this.dpr}px monospace`;
    this.outlinedText(this.placing ? (this.placing.kind === "prop" && this.placing.how) || "" : "Moving the furniture · click a piece to pick it up · B or Esc when you are done", this.canvas.width / 2, 64 * this.dpr, "#ecd27a");
    const piece = this.hoveredPiece;
    if (!piece) return;
    this.ctx.font = `bold ${11 * this.dpr}px monospace`;
    const at = this.toCanvas(piece.pos.x, piece.pos.y, cam);
    this.outlinedText(this.pieceName(piece), at.x, at.y - (piece.variant.anchor[1] + 2) * this.scale, "#f3ead0");
  }

  /** A rock's kind, over the one under the pointer, and whether it is mined out. */
  private drawRockName(cam: Vec2): void {
    const prop = this.hoveredRock;
    if (!prop?.rock || this.trades.work) return;
    const at = this.toCanvas(prop.pos.x, prop.pos.y, cam);
    this.ctx.font = `bold ${11 * this.dpr}px monospace`;
    this.ctx.textAlign = "center";
    const spent = this.trades.strikesLeft(prop) <= 0;
    this.outlinedText(`${ROCKS[prop.rock.kind].name}${spent ? " · mined out" : ""}`, at.x, at.y - prop.variant.anchor[1] * this.scale - 4 * this.dpr, spent ? "#c9b994" : "#f3ead0");
  }

  /** A twinkle over each body that still carries loot (Game.loot): click it to take it. */
  private drawLoot(cam: Vec2): void {
    if (!this.loot.size) return;
    const ctx = this.ctx;
    const s = this.scale;
    for (const c of this.loot.keys()) {
      if (c.alive || c.opacity < 0.5) continue;
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      const k = 0.55 + 0.45 * Math.sin(this.time * 4 + c.pos.x);
      const r = (2.5 + 1.5 * k) * s;
      const y = p.y - (c.def.pickBox[1] * 0.35 + 4) * s;
      ctx.fillStyle = `rgba(255, 226, 140, ${0.5 + 0.5 * k})`;
      ctx.beginPath();
      ctx.moveTo(p.x, y - r * 1.6);
      ctx.lineTo(p.x + r * 0.45, y);
      ctx.lineTo(p.x, y + r * 1.6);
      ctx.lineTo(p.x - r * 0.45, y);
      ctx.closePath();
      ctx.moveTo(p.x - r * 1.6, y);
      ctx.lineTo(p.x, y + r * 0.45);
      ctx.lineTo(p.x + r * 1.6, y);
      ctx.lineTo(p.x, y - r * 0.45);
      ctx.closePath();
      ctx.fill();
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
    const region = this.region;
    const ox = region.origin.x;
    const oy = region.origin.y;
    for (let ly = 0; ly < region.size; ly++) {
      for (let lx = 0; lx < region.size; lx++) {
        const tx = lx + ox;
        const ty = ly + oy;
        if (this.world.tileAt(tx, ty) !== 1) continue;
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
    // Blockers, in the region's own coordinates.
    for (let ty = 0; ty < region.size; ty++) {
      for (let tx = 0; tx < region.size; tx++) {
        for (const o of region.map.blockersIn(tx, ty)) {
          if (o.kind === "circle") {
            if (Math.floor(o.x) === tx && Math.floor(o.y) === ty) ring({ x: o.x + ox, y: o.y + oy }, o.r, "rgba(255,255,255,0.6)");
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
            const q = this.toCanvas(x + ox, y + oy, cam);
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
      const y = Math.round(p.y - this.topOf(c) * this.scale - 10 * d);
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
        else this.outlinedText(c.might ? `${c.def.name}, level ${c.might.level}` : c.def.name, p.x, y - 5 * d, "#f3ead0");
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
    for (const prop of this.standingProps()) {
      if (!prop.asset.meta.structure?.chimneys || this.region.data.interior) continue;  // indoors it goes up the house's own
      const thick = prop.state === BANKED ? BANKED_SMOKE : 1;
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
          const alpha = 0.7 * thick * Math.min(1, age * 8) * Math.pow(1 - age, 1.2);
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

  /** Tentacles flung out (Tentacle): thick at the root, tapering, ringed and writhing, pale with
   *  suckers beneath, and coiled about whoever they hold. */
  private drawTentacles(cam: Vec2): void {
    if (!this.tentacles.length) return;
    const ctx = this.ctx;
    const s = this.scale;
    const m = PIXELS_PER_METER * s;
    const disc = (x: number, y: number, r: number) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const k of this.tentacles) {
      const root = k.from.radius * 0.75;
      const run = k.len - root;
      if (run < 0.3) continue;
      const taut = k.phase === "hold" ? 0.45 : 1;
      const n = Math.max(8, Math.ceil(run * 7));
      const pts: { x: number; y: number; r: number }[] = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const d = root + run * u;
        // It writhes most in the middle: from side to side, and up off the water.
        const swell = Math.sin(Math.PI * u);
        const side = Math.sin(u * 7 - this.time * 6 + k.seed) * 0.4 * swell * taut;
        const p = this.toCanvas(k.from.pos.x + k.dir.x * d - k.dir.y * side, k.from.pos.y + k.dir.y * d + k.dir.x * side, cam);
        const up = 0.25 + (0.7 + 0.25 * Math.sin(u * 5 - this.time * 5 + k.seed)) * swell * taut + (k.phase === "hold" ? 0.35 * u : 0);
        pts.push({ x: p.x, y: p.y - up * m * SMOKE_UP, r: (0.25 - 0.17 * u) * m });
      }
      ctx.fillStyle = "#1c0d12";
      for (const p of pts) disc(p.x, p.y, p.r + 1.4 * s);
      ctx.fillStyle = "#d6a58c";
      for (const p of pts) disc(p.x, p.y + p.r * 0.12, p.r * 0.95);
      ctx.fillStyle = "#6f3345";
      for (const p of pts) disc(p.x, p.y - p.r * 0.16, p.r * 0.84);
      ctx.fillStyle = "#91485d";
      for (const p of pts) disc(p.x - p.r * 0.12, p.y - p.r * 0.38, p.r * 0.45);
      // Its rings, and the suckers along its underside.
      for (let i = 2; i < pts.length - 1; i += 2) {
        const p = pts[i];
        ctx.fillStyle = "#4b2031";
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - p.r * 0.8), Math.max(1, s), p.r * 1.1);
        ctx.fillStyle = "#f0cdb2";
        disc(p.x, p.y + p.r * 0.62, Math.max(0.8 * s, p.r * 0.2));
      }
      const c = k.held;
      if (!c) continue;
      const at = this.toCanvas(c.pos.x, c.pos.y, cam);
      const w = (c.radius + 0.1) * m;
      for (let i = 0; i < 3; i++) {
        const y = at.y - (0.3 + i * 0.24) * m;
        const squeeze = 1 + 0.06 * Math.sin(this.time * 7 + i);
        for (const [color, width] of [["#1c0d12", 7], ["#6f3345", 4.6], ["#91485d", 1.6]] as const) {
          ctx.strokeStyle = color;
          ctx.lineWidth = (width - i * 0.8) * s;
          ctx.beginPath();
          ctx.ellipse(at.x, y, w * squeeze, w * 0.45, -0.12, 0.05, Math.PI - 0.05);
          ctx.stroke();
        }
      }
    }
  }

  private drawArrows(cam: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    const lift = (h: number) => h * PIXELS_PER_METER * SMOKE_UP * s;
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
        ctx.translate(at.x, at.y - lift(a.height) * 1.4);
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
      head.y -= lift(a.height);
      tail.y -= lift(a.height - a.climb * ARROW_LENGTH);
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
   *  square, it is held ready for clicks on its targets. */
  private useHotbar(i: number, fromKey: boolean): void {
    const e = this.hero.hotbar[i];
    const p = this.player;
    if (!e || !p.alive) return;
    if (e.kind === "spell") {
      if (this.book.open) return;  // the game is paused: spells wait
      if (fromKey) {
        const inp = this.input;
        this.castSpell(e.id, this.mouseToWorld(inp.mouseX, inp.mouseY), this.pick(inp.mouseX, inp.mouseY), i);
      } else this.castOrAim(e.id, i);
      return;
    }
    const name = ITEMS[e.id]?.name ?? e.id;
    const casts = ITEMS[e.id]?.casts;
    if (casts) {
      if (this.book.open) return;
      const inp = this.input;
      if (fromKey) this.castSpell(casts.spell, this.mouseToWorld(inp.mouseX, inp.mouseY), this.pick(inp.mouseX, inp.mouseY), i, e.id);
      else this.castOrAim(casts.spell, i, e.id);
      return;
    }
    const at = this.hero.bag.findIndex((st) => st?.id === e.id);
    if (at < 0) {
      this.note({ text: `No ${name} left`, color: "#c9b994" });
      return;
    }
    if (ITEMS[e.id]?.travels) {
      this.hotbar.flash(i);
      this.travelBy(e.id);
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
    const over = this.dialogue.open || this.shopWindow.open || this.giftWindow.open
      || this.desk.open || this.workshop.open || this.menu.open || !!this.sleep || !this.player?.alive;
    if (over || this.book.open) this.aiming = null;
    this.hotbar.update(this.canvas, !over);
  }

  // ------------------------------------------------------------ magic

  /** A spell from a click (the hotbar or the book): cast at once if it needs no target,
   *  otherwise held ready for clicks on them (a second click on its square puts it away). */
  private castOrAim(id: SpellId, index: number | null, item?: string): void {
    if (this.aiming?.spell === id && this.aiming.item === item) {
      this.aiming = null;
      return;
    }
    this.aiming = null;
    if (SPELLS[id].target === "self") {
      this.castSpell(id, null, null, index, item);
      return;
    }
    // Not worth aiming what cannot be cast.
    const why = this.castBlock(id, item);
    if (why) this.note({ text: why, color: "#c9b994" });
    else this.aiming = { spell: id, index, item };
  }

  /** Why the player cannot cast a spell now (the book, ME, a horse, the wait), or null. `item`:
   *  out of a worn thing that casts it, which wants a charge and nothing else. */
  private castBlock(id: SpellId, item?: string): string | null {
    const p = this.player;
    if (!p.alive) return "You have fallen";
    if (p.mount) return "Get down to cast (X)";
    const why = !item ? cannotCast(this.hero, id) : !this.hero.castsWorn(item) ? `Wear the ${ITEMS[item].name} to cast from it`
      : this.hero.chargesLeft(item) < 1 ? `The ${ITEMS[item].name} is spent; it wakes again in time` : null;
    if (why) return why;
    const wait = this.spellWait[id]?.left ?? 0;
    return wait > 0 ? `${SPELLS[id].name} is not ready (${wait.toFixed(1)}s)` : null;
  }

  /**
   * Casts a spell: at the point `at` (a bolt flies toward it), on the creature `on` (or the
   * one nearest the point), or on the player. Spends its ME, which is practice toward a
   * deeper pool, and starts its wait. Out of a worn thing (`item`) it costs a charge, teaches
   * nothing, and is as strong as the thing.
   */
  private castSpell(id: SpellId, at: Vec2 | null, on: Character | null, index: number | null, item?: string): void {
    const def = SPELLS[id];
    const p = this.player;
    const why = this.castBlock(id, item);
    if (why) {
      this.note({ text: why, color: "#c9b994" });
      return;
    }
    const e = def.effect;
    let victim: Character | null = null;
    if (def.target === "creature") {
      const range = "range" in e ? e.range : SPELL_REACH;
      // Soothing and befriending are for animals; anything else (binding) for whoever can be struck.
      const beasts = e.kind === "soothe" || e.kind === "befriend";
      // (A bird on the wing can be struck by a spell, but hears nothing.)
      const fits = (c: Character) => this.canHit(p, c, true, beasts ? null : on) && (!beasts || (!!c.def.animal && !this.npcOf(c)?.who && !this.npcOf(c)?.summoned));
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
    if (this.trades.work) this.trades.stopWork();
    if (item) this.hero.spendCast(item);
    const up = item ? null : this.hero.spendMe(def.cost);
    const learnt = item ? [] : this.hero.practiseSchools(id);
    if (!item) this.people.journal.cast(id);
    this.spellWait[id] = { left: def.cooldown, of: def.cooldown };
    if (index !== null) this.hotbar.flash(index);
    // A glow at the hands as the words are said.
    const hand = { x: p.pos.x + p.aimDir.x * 0.35, y: p.pos.y + p.aimDir.y * 0.35 };
    this.bursts.push({ pos: hand, radius: 0.35, height: 1.15, color: def.tint, t: 0, life: 0.3 });

    this.workSpell(p, this.hero, id, at, on, victim, item ? ITEMS[item].casts!.power : undefined);
    for (const n of learnt) this.note(n);
    if (up) this.note(up);
  }

  /** What a spell does, cast by the player or a member of the party (`p`, with their kit): at a
   *  point, on the creature aimed at (`on`), or on the one it was found to reach (`victim`). `power`: a thing's, in place of the caster's. */
  private workSpell(p: Character, kit: Hero, id: SpellId, at: Vec2 | null, on: Character | null, victim: Character | null, power = spellPower(kit, id)): void {
    const def = SPELLS[id];
    const e = def.effect;
    // Harm also grows with what is drunk or worn for the spell's school (gear.ts, spellHarm).
    const harm = power * spellHarm(kit, id);
    const scale = (d: [number, number]): [number, number] => [Math.round(d[0] * harm), Math.round(d[1] * harm)];
    const kind = spellKind(id);
    switch (e.kind) {
      case "bolt": {
        // At the creature clicked or under the pointer (see aimAt), else the ground there; a
        // volley fans out about that line.
        const mark = on && this.canHit(p, on, true, on) ? on : null;
        if (mark?.flying) this.leadMark(p, mark, e.speed);
        else {
          const to = mark?.pos ?? at!;
          p.face({ x: to.x - p.pos.x, y: to.y - p.pos.y });
        }
        const aim = Math.atan2(p.aimDir.y, p.aimDir.x);
        const n = e.count ?? 1;
        for (let i = 0; i < n; i++) {
          const a = aim + (((i - (n - 1) / 2) * (e.spread ?? 0)) * Math.PI) / 180;
          this.launchBolt(p, { x: Math.cos(a), y: Math.sin(a) }, e, power, kind, mark);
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
        // The player's own healing is for themselves; a member's, for whoever needs it.
        const who = p === this.player ? p : on ?? p;
        const got = heal(who, this.kitOf(who));
        const centre = e.party ? p : who;
        this.bursts.push({ pos: { ...centre.pos }, radius: e.party ?? 0.9, height: e.party ? 0 : 0.9, color: def.tint, t: 0, life: 0.7, ring: !!e.party });
        const shown = (c: Character, n: number) => {
          if (n > 0) this.floaters.push({ pos: { ...c.pos }, text: `+${Math.round(n)}`, color: "#7fdc6a", t: 0, big: false });
        };
        if (who !== this.player) shown(who, got);
        else this.note({ text: got > 0 ? `+${Math.round(got)} HP${e.over ? ` over ${e.over}s` : ""}` : e.cures ? "Cleansed" : "Already at full health", color: "#7fdc6a" });
        if (e.party) {
          for (const c of [this.player, ...this.members.map((n) => n.c), ...this.allies.map((n) => n.c)]) {
            if (c !== who && this.dist(c, p) <= e.party) shown(c, heal(c, this.kitOf(c)));
          }
        }
        break;
      }
      case "light":
        this.wisp = e.seconds * power;
        this.wispRadius = e.radius;
        this.bursts.push({ pos: { ...p.pos }, radius: 0.6, height: 1.9, color: def.tint, t: 0, life: 0.6 });
        break;
      case "blast": {
        this.bursts.push({ pos: { ...p.pos }, radius: e.radius, height: 0, color: def.tint, t: 0, life: 0.45, ring: true });
        this.living.burnWebs(p.pos, e.radius, kind);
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
        this.living.burnWebs(spot, e.radius, kind);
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
        kit.bless(id, e.charm, e.seconds * power);
        this.bursts.push({ pos: { ...p.pos }, radius: 0.9, height: 0.9, color: def.tint, t: 0, life: 0.7 });
        if (p === this.player) {
          this.note({ text: def.name, color: def.tint });
          this.syncHero();
        } else this.redress(p);
        break;
      case "summon":
        void this.summon(p, e.sheet, e.count, e.seconds * power, def.tint);
        break;
      case "befriend":
        this.befriend(victim!, e.seconds * power, def.tint);
        break;
      case "fear": {
        this.bursts.push({ pos: { ...p.pos }, radius: e.radius, height: 0, color: def.tint, t: 0, life: 0.6, ring: true });
        this.shake = Math.max(this.shake, 0.2);
        for (const n of this.npcs) {
          if (!n.c.alive || n.c.faction !== "monster" || this.dist(n.c, p) > e.radius || this.under(n.c)) continue;
          if (n.c.maxHp >= FEARLESS_HP) {
            this.floaters.push({ pos: { ...n.c.pos }, text: "Unmoved", color: "#a8a49a", t: 0, big: false });
            continue;
          }
          if (!(n.brain instanceof Brain)) continue;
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
  }

  /** A member of the party casts what is worth casting now, if anything (membermagic.ts): on a
   *  friend who is hurt, on themselves, or at the foe they fight. As for the player, it costs
   *  ME and is practice. */
  memberCast(n: Npc, target: Character | null): boolean {
    const { c, kit } = n;
    if (!kit?.spells.length || c.stunned) return false;
    const foes = this.foes();
    const cast = chooseCast({
      me: c, kit, target, foes,
      friends: [this.player, ...this.members.map((m) => m.c)].map((f) => ({ c: f, kit: this.kitOf(f) })),
      bystanders: this.npcs.filter((x) => x.c.alive && x.c.faction !== "player" && !foes.includes(x.c)).map((x) => x.c),
      helped: this.allies.length > 0,
      mendsOnly: this.party.has(n.who!.id) && ["heal", "flee"].includes(this.party.order(n.who!.id)),
      ready: (id) => !(n.spellWait?.[id] ?? 0),
      resist: (f, kind) => this.resistOf(f, kind),
      clear: (a, b) => this.world.lineClear(a, b, 0.05),
    });
    if (!cast) return false;
    const def = SPELLS[cast.id];
    const to = cast.on ?? target;
    if (to && to !== c) c.face({ x: to.pos.x - c.pos.x, y: to.pos.y - c.pos.y });
    kit.spendMe(def.cost);
    (n.spellWait ??= {})[cast.id] = def.cooldown;
    this.bursts.push({ pos: { x: c.pos.x + c.aimDir.x * 0.35, y: c.pos.y + c.aimDir.y * 0.35 }, radius: 0.35, height: 1.15, color: def.tint, t: 0, life: 0.3 });
    this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.4 }, text: def.name, color: def.tint, t: 0, big: false });
    this.workSpell(c, kit, cast.id, cast.at, cast.on, cast.on);
    for (const note of kit.practiseSchools(cast.id)) this.memberLearnt(n, note);
    return true;
  }

  /** Practice for a member of the party, as the player's own. */
  memberPractise(n: Npc, skill: SkillId, amount: number): void {
    const up = n.kit?.practise(skill, amount);
    if (up) this.memberLearnt(n, up);
  }

  private memberLearnt(n: Npc, up: Note): void {
    this.note({ text: `${n.who!.def.name}: ${up.text}`, color: up.color });
    this.redress(n.c);
  }

  /** Someone hired changes weapons, if another of theirs serves better now (membermagic.ts). */
  takeArms(n: Npc, close: boolean | null, sure = false): boolean {
    if (!n.kit || !takeArms(n.kit, close, sure)) return false;
    this.redress(n.c);
    return true;
  }

  /** Someone's kit has changed what they can do: their weapon's pace, their legs, their looks. */
  redress(c: Character): void {
    const n = this.npcOf(c);
    if (n?.kit && n.outfit) this.dress(c, this.live.shown(n), n.outfit);
  }

  /** The member near the player who is best at a trade, if better than the player. */
  helper(skill: SkillId): Npc | null {
    let best: Npc | null = null;
    let level = this.hero.skill(skill);
    for (const n of this.members) {
      if (!n.c.alive || !n.kit || this.dist(n.c, this.player) > HELP_REACH || n.kit.skill(skill) <= level) continue;
      level = n.kit.skill(skill);
      best = n;
    }
    return best;
  }

  /** Looses a spell's bolt from `from` along `dir` (a unit vector), its damage scaled by
   *  `power`: a cast, or a shot from a charged staff or wand. */
  private launchBolt(from: Character, dir: Vec2, e: Extract<SpellEffect, { kind: "bolt" }>, power: number, kind: DamageKind, mark: Character | null = null): void {
    this.bolts.push({
      pos: { x: from.pos.x + dir.x * 0.4, y: from.pos.y + dir.y * 0.4 }, dir: { ...dir }, speed: e.speed, left: e.range, from, kind,
      damage: [Math.max(1, Math.round(e.damage[0] * power)), Math.max(1, Math.round(e.damage[1] * power))],
      knockback: e.knockback, color: e.color, size: e.size, burst: e.burst, hold: e.hold,
      inflicts: e.inflicts, chain: e.chain, steady: e.steady, pierce: e.pierce, struck: e.pierce ? new Set() : undefined, ...this.flightAt(from, mark),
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
      if (!this.world.onGround(q.x, q.y) || this.world.blocksArrow(q.x, q.y)) break;
      if (this.world.isClear(q.x, q.y, p.radius) && this.waterDepth(q) < BLINK_DEPTH) best = q;
    }
    return best;
  }

  /** Calls creatures of a kind to the caster's side (`p`) for a while (a summoning spell). */
  private async summon(p: Character, key: SheetKey, count: number, seconds: number, tint: string): Promise<void> {
    const region = this.world.here;
    await this.sheet(key);
    if (this.world.here !== region || !p.alive) return;
    for (let i = 0; i < count; i++) {
      const a = Math.atan2(-p.aimDir.y, -p.aimDir.x) + (i - (count - 1) / 2) * 0.9;
      const spot = this.world.nearestClear({ x: p.pos.x + Math.cos(a) * 1.6, y: p.pos.y + Math.sin(a) * 1.6 }, DEFS[key].radius);
      const npc = this.living.makeNpc(key, spot);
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
      focus: () => this.focus,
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
      this.living.removeNpc(n);
    }
  }

  /** Shoots at the pointer rather than swinging: a bow or charged item, or a spell in hand. */
  private get shooter(): boolean {
    return this.hero.shoots || !!this.hero.heldSpell;
  }

  /** A right click's blow, from where the player stands: a shot at the pointer (`aimAt`), or a
   *  swing toward whatever is under it (animals too), else toward the spot. With a spell in hand,
   *  it is cast there as from its hotbar key; `again` (the button held on) casts only when it can,
   *  without saying why not. */
  private swingAtPointer(cssX: number, cssY: number, again = false): void {
    const p = this.player;
    if (p.mount) return;
    const spell = this.hero.heldSpell;
    if (spell) {
      if (again && this.castBlock(spell)) return;
      if (this.book.open) return;
      this.castSpell(spell, this.mouseToWorld(cssX, cssY), this.pick(cssX, cssY), null);
      return;
    }
    const picked = this.hero.shoots ? null : this.pick(cssX, cssY);
    const { at, mark } = this.hero.shoots ? this.aimAt(cssX, cssY)
      : { at: picked && picked.faction !== "player" ? picked.pos : this.mouseToWorld(cssX, cssY), mark: null };
    const aim = { x: at.x - p.pos.x, y: at.y - p.pos.y };
    this.strike(Math.hypot(aim.x, aim.y) > 1e-3 ? aim : undefined, mark);
  }

  /** The player's blow or shot along `aim`, at `mark` if it is aimed at someone. */
  private strike(aim: Vec2 | undefined, mark: Character | null): boolean {
    if (!this.player.tryAttack(aim)) return false;
    this.mark = mark;
    return true;
  }

  /** Where a shot or bolt aimed at the pointer goes: at the creature under it (its picture,
   *  as clicking finds it, not only its feet), when it can be struck, which is then its `mark`;
   *  else the ground there. Aiming at a foe's middle then hits it, as it looks it should. */
  private aimAt(cssX: number, cssY: number): { at: Vec2; mark: Character | null } {
    const c = this.pick(cssX, cssY);
    if (c && this.canHit(this.player, c, true, c)) return { at: { ...c.pos }, mark: c };
    return { at: this.mouseToWorld(cssX, cssY), mark: null };
  }

  /** Turns `att` to shoot where `mark`, on the move, will be when a shot of this speed gets
   *  there. */
  private leadMark(att: Character, mark: Character, speed: number): void {
    const v = mark.velocity;
    let to = mark.pos;
    for (let i = 0; i < 4; i++) {
      const t = Math.hypot(to.x - att.pos.x, to.y - att.pos.y) / speed;
      to = { x: mark.pos.x + v.x * t, y: mark.pos.y + v.y * t };
    }
    att.face({ x: to.x - att.pos.x, y: to.y - att.pos.y });
  }

  /** How high a shot of `att`'s flies: level, or up at the middle of a mark in the air. */
  private flightAt(att: Character, mark: Character | null): Flight {
    const climb = mark?.flying ? (this.heightOf(mark) - ARROW_HEIGHT) / Math.max(1, this.dist(att, mark)) : 0;
    return { height: ARROW_HEIGHT, climb, mark };
  }

  /** How far above its spot on the ground the middle of a creature's picture is, metres. */
  private heightOf(c: Character): number {
    return Math.max(0, c.anim.middle()) / (PIXELS_PER_METER * SMOKE_UP);
  }

  /** How far above its spot on the ground a creature's picture reaches, sprite pixels: where its
   *  bar and name go. */
  private topOf(c: Character): number {
    return c.flying ? Math.max(c.def.pickBox[1], c.anim.reachUp()) : c.def.pickBox[1];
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
        b.height += b.climb * step;
        if (!this.world.onGround(b.pos.x, b.pos.y) || this.world.blocksArrow(b.pos.x, b.pos.y)) {
          this.boltLands(b, null);
          return false;
        }
        for (const c of this.characters) {
          if (!this.canHit(b.from, c, true, b.mark) || b.struck?.has(c)) continue;
          if (Math.hypot(c.pos.x - b.pos.x, c.pos.y - b.pos.y) > c.radius + b.size + this.slack(b.from)) continue;
          this.hit(b.from, c, { damage: b.damage, knockback: b.knockback, magic: true, kind: b.kind });
          if (b.hold && c.alive && !this.shrugs(c, "root")) c.rooted = Math.max(c.rooted, b.hold);
          if (b.inflicts && c.alive && this.rng() < b.inflicts.chance) this.inflict(c, b.inflicts, b.from);
          if (b.chain) this.chainFrom(b, c);
          if (b.struck) {
            b.struck.add(c);
            this.bursts.push({ pos: { ...b.pos }, radius: b.size * 3, height: b.height, color: b.color, t: 0, life: 0.25 });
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
    const FRONT = 2;   // how fast the front of the fire runs out: its whole length this many times a second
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
      // A longer breath has more of them, up to four times a short one's, and bigger as they go.
      const long = Math.min(4, Math.max(1, def.length / 7));
      for (let i = 0; i < Math.ceil(90 * long * dt); i++) {
        const spread = (this.rng() - 0.5) * Math.atan2(def.width / 2, def.length) * 2;
        const a2 = aim + spread;
        const speed = def.length * (1.6 + this.rng() * 0.8);
        this.flames.push({ pos: { ...origin }, vel: { x: Math.cos(a2) * speed, y: Math.sin(a2) * speed }, height: up,
          t: 0, life: 0.45 + this.rng() * 0.2, size: (0.25 + this.rng() * 0.25) * Math.sqrt(long) });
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
        if (along < -c.radius || along > Math.min(1, b.t * FRONT) * def.length + c.radius) continue;
        const side = Math.abs(-dx * b.dir.y + dy * b.dir.x);
        const half = 0.4 + (def.width / 2 - 0.4) * Math.max(0, along) / def.length;
        if (side > half + c.radius) continue;
        if (!this.world.lineClear(origin, c.pos, 0.05)) continue;  // behind a pillar
        this.hit(att, c, { damage: b.attack.damage, knockback: b.attack.knockback, kind: b.attack.kind, inflicts: b.attack.inflicts });
        if (c === this.player) this.people.journal.saw(att.def.sheet, "breath");
      }
      // Scorch the ground along it.
      for (let k = 0; k < 3 * long; k++) {
        const d = def.length * (0.25 + 0.7 * this.rng()) * Math.min(1, b.t * FRONT);
        const off = (this.rng() - 0.5) * def.width * (d / def.length);
        const at = { x: origin.x + b.dir.x * d - b.dir.y * off, y: origin.y + b.dir.y * d + b.dir.x * off };
        if (this.world.onGround(at.x, at.y) && this.world.depthAt(at.x, at.y) < 0.05 && this.world.lineClear(origin, at, 0.05)) {
          this.scorches.push({ pos: at, radius: 0.5 + this.rng() * 0.5, t: 0, life: 40 });
        }
      }
      if (this.scorches.length > 160) this.scorches.splice(0, this.scorches.length - 160);
      return true;
    });
    this.flames = this.flames.filter((f) => {
      f.t += dt;
      // On along its way, in steps small enough that a pillar or a wall stops it.
      const steps = Math.max(1, Math.ceil((Math.hypot(f.vel.x, f.vel.y) * dt) / 0.4));
      for (let i = 0; i < steps; i++) {
        f.pos = { x: f.pos.x + (f.vel.x * dt) / steps, y: f.pos.y + (f.vel.y * dt) / steps };
        if (!this.world.isWalkable(f.pos.x, f.pos.y, true, true)) return false;
      }
      f.height = Math.max(0.2, f.height - dt * 2.5);
      return f.t < f.life;
    });
    this.scorches = this.scorches.filter((sc) => (sc.t += dt) < sc.life);
  }

  /** Tentacles flung out (AttackDef.tentacles): each runs out along its line to the first foe in
   *  its way, drags them into the shallows and holds them till something looses it. */
  private updateTentacles(dt: number): void {
    const STEP = 0.2;
    this.tentacles = this.tentacles.filter((k) => {
      const { from, attack } = k;
      const def = attack.tentacles!;
      if (k.phase !== "back" && (!from.alive || this.under(from) || !this.npcOf(from))) this.loose(k);
      if (k.phase === "out") {
        for (let left = def.speed * dt; left > 0 && k.phase === "out"; left -= STEP) {
          k.len += Math.min(STEP, left);
          const tip = { x: from.pos.x + k.dir.x * k.len, y: from.pos.y + k.dir.y * k.len };
          const c = this.characters.find((o) => this.canHit(from, o, true) && Math.hypot(o.pos.x - tip.x, o.pos.y - tip.y) <= o.radius + 0.25
            && !this.tentacles.some((o2) => o2.held === o));
          if (c) this.seize(k, c);
          else if (k.len >= attack.range + from.radius || !this.world.onGround(tip.x, tip.y) || this.world.blocksArrow(tip.x, tip.y)) k.phase = "back";
        }
      } else if (k.phase === "hold") {
        const c = k.held!;
        k.t += dt;
        if (k.goal) {
          const to = { x: k.goal.x - c.pos.x, y: k.goal.y - c.pos.y };
          const d = Math.hypot(to.x, to.y);
          const step = Math.min(d, DRAG_SPEED * dt);
          const was = c.pos;
          if (d > 0.05) this.moveBody(c, (to.x / d) * step, (to.y / d) * step);
          if (d <= 0.05 || Math.hypot(c.pos.x - was.x, c.pos.y - was.y) < step * 0.2) k.goal = null;
        }
        const d = this.dist(from, c);
        if (d > 0.01) k.dir = { x: (c.pos.x - from.pos.x) / d, y: (c.pos.y - from.pos.y) / d };
        k.len = d;
        if (!c.alive || c.hidden) this.loose(k);
        else if (k.t >= def.seconds) this.loose(k, "Let go");
        else if (c.rooted <= 0) this.loose(k, "Slipped free");
        else if (k.hp - from.hp + k.battered >= def.breaks) this.loose(k, "Broken free");
        else if (d > attack.range + from.radius + 3) this.loose(k);
      } else {
        k.len -= def.speed * 0.8 * dt;
        return k.len > from.radius && from.alive;
      }
      return true;
    });
    for (const n of this.npcs) {
      if (n.brain instanceof DeepBrain) n.brain.held = this.tentacles.filter((k) => k.from === n.c && k.held).map((k) => k.held!);
    }
  }

  /** A tentacle strikes `c`, and takes hold unless the blow missed or they slip it. */
  private seize(k: Tentacle, c: Character): void {
    const a = k.attack;
    k.phase = "back";
    const before = c.hp;
    this.hit(k.from, c, { damage: a.damage, knockback: 0, kind: a.kind });
    if (!c.alive || c.hp >= before || this.shrugs(c, "grab")) return;
    if (c === this.player) {
      if (c.mount) this.dismount();
      this.playerPath = null;
      this.people.journal.saw(k.from.def.sheet, "grip");
      this.shake = Math.max(this.shake, 0.25);
    }
    k.phase = "hold";
    k.held = c;
    k.t = 0;
    k.hp = k.from.hp;
    k.battered = 0;
    c.afflict("root", a.tentacles!.seconds + 0.5, 0, k.from);
    // To the first water on the way deep enough to hold them in, if they are not in it already.
    k.goal = null;
    const d = this.dist(c, k.from);
    for (let m = 0; m < d - k.from.radius; m += 0.1) {
      const q = { x: c.pos.x - k.dir.x * m, y: c.pos.y - k.dir.y * m };
      if (this.waterDepth(q) < DRAG_DEPTH) continue;
      if (m > 0) k.goal = q;
      break;
    }
    this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text: "Seized", color: "#e08a9a", t: 0, big: false });
  }

  /** A tentacle lets go of whoever it holds, and is drawn in. */
  private loose(k: Tentacle, text?: string): void {
    const c = k.held;
    k.phase = "back";
    k.held = null;
    k.goal = null;
    if (!c) return;
    c.cure("root");
    if (text && c.alive) this.floaters.push({ pos: { x: c.pos.x, y: c.pos.y - 0.3 }, text, color: "#c9e0b0", t: 0, big: false });
  }

  /** `att`'s blow lands on the tentacles in front of them that hold somebody (or on the one that holds
   *  them): a blade cuts one loose, anything else wears at its grip. */
  private strikeTentacles(att: Character, kit: Hero | null): void {
    const reach = att.attack.range + att.radius;
    const kind = kit ? WEAPONS[kit.weapon].kind : att.attack.kind;
    const [lo, hi] = kit ? kit.damage : att.attack.damage;
    for (const k of this.tentacles) {
      if (k.phase !== "hold") continue;
      let near = k.held === att;
      for (let r = 0; !near && r <= reach; r += 0.2) {
        // How far this point of the swing is from the tentacle's line.
        const x = att.pos.x + att.aimDir.x * r - k.from.pos.x;
        const y = att.pos.y + att.aimDir.y * r - k.from.pos.y;
        const along = Math.max(0, Math.min(k.len, x * k.dir.x + y * k.dir.y));
        near = Math.hypot(x - k.dir.x * along, y - k.dir.y * along) < TENTACLE_THICK;
      }
      if (!near) continue;
      if (kind === "cut") this.loose(k, "Cut free");
      else k.battered += (lo + hi) / 2;
    }
  }

  /** One of the deep, dead, washes in to where the player can wade to it for what it carries. */
  private washIn(): void {
    for (const n of this.npcs) {
      const c = n.c;
      if (c.alive || !c.def.deep) continue;
      const to = { x: this.player.pos.x - c.pos.x, y: this.player.pos.y - c.pos.y };
      const d = Math.hypot(to.x, to.y);
      const go = this.loot.has(c) && d > c.radius + 0.6 ? WASH_SPEED / d : 0;
      c.glide = { x: to.x * go, y: to.y * go };
    }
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

  /** The reach of a blow nothing turns (AttackDef.unavoidable), a ring on the ground that fills
   *  from the middle as the blow winds up: whoever stands in it as it fills is struck. */
  private drawSpinReach(cam: Vec2): void {
    const ctx = this.ctx;
    const s = this.scale;
    for (const c of this.characters) {
      const a = c.attack;
      if (!a.unavoidable || !c.alive || c.hidden || !c.isAttacking || c.anim.frame >= a.hitFrame) continue;
      const wound = Math.min(1, c.anim.time / Math.max(0.01, c.anim.timeTo(a.hitFrame, a.state)));
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      // A circle on the ground reaches this far to either side on the canvas (iso.ts).
      const rx = (a.range + c.radius) * Math.SQRT2 * HALF_W * s;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, rx / 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(220,60,30,0.14)";
      ctx.fill();
      ctx.strokeStyle = `rgba(255,120,60,${0.55 + 0.4 * wound})`;
      ctx.lineWidth = Math.max(2, 2.5 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * wound, (rx * wound) / 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(230,70,30,0.22)";
      ctx.fill();
    }
  }

  /** Lightning leaps from the one a bolt struck on from body to body, each once, the harm
   *  falling off with each leap (CHAIN_FALLOFF), or for a steady bolt not at all. */
  private chainFrom(b: Bolt, first: Character): void {
    const mid = (b.damage[0] + b.damage[1]) / 2;
    this.leaps(b.from, first, b.chain!, mid, b.color, b.steady, (o, n) => {
      const share = n / mid;
      const dmg: [number, number] = [Math.max(1, Math.round(b.damage[0] * share)), Math.max(1, Math.round(b.damage[1] * share))];
      this.hit(b.from, o, { damage: dmg, knockback: 0.5, magic: true, kind: b.kind });
    });
  }

  /** Lightning from `att`'s strike on `first` (for `harm`) leaping on `count` times, each time
   *  to the nearest foe within CHAIN_REACH of the last one struck that it has not yet struck;
   *  `strike` lands each leap with its share of the harm (CHAIN_FALLOFF), or all of it if `steady`. */
  private leaps(att: Character, first: Character, count: number, harm: number, color: string, steady: boolean | undefined, strike: (o: Character, harm: number) => void): void {
    const hit = new Set<Character>([first]);
    let from = first;
    for (let i = 0; i < count; i++) {
      let next: Character | null = null;
      let best = CHAIN_REACH;
      for (const c of this.characters) {
        if (hit.has(c) || !this.canHit(att, c, true)) continue;
        const d = this.dist(c, from) - c.radius;
        if (d < best) {
          best = d;
          next = c;
        }
      }
      if (!next) return;
      this.zap(from.pos, next.pos, color);
      strike(next, steady ? harm : harm * CHAIN_FALLOFF[Math.min(i, CHAIN_FALLOFF.length - 1)]);
      hit.add(next);
      from = next;
    }
  }

  /** Where a bolt ends: a flash, and for a bursting one, harm all round (but to `struck`,
   *  already hit). */
  private boltLands(b: Bolt, struck: Character | null): void {
    this.bursts.push({ pos: { ...b.pos }, radius: b.burst ?? b.size * 3, height: b.height, color: b.color, t: 0, life: b.burst ? 0.5 : 0.25 });
    this.living.burnWebs(b.pos, b.burst ?? 0.5, b.kind);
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
        if (!c.alive) continue;
        const p = this.toCanvas(c.pos.x, c.pos.y, cam);
        ctx.globalAlpha = c.opacity * Math.min(1, dark * 1.2);
        c.anim.draw(ctx, p.x, p.y, s);
      }
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = (x: number, y: number, r: number, color: string, alpha: number, core = true) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, core ? `rgba(255,255,255,${alpha})` : hexA(color, alpha));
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
        glow(t.x, t.y - lift(b.height - b.climb * k * 0.22), r * (1 - k * 0.16), b.color, 0.35 * (1 - k * 0.2));
      }
      glow(at.x, at.y - lift(b.height), r, b.color, 1);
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
    // ...with a halo about the light, flickering, faint by day. A dead one leaves only a dull,
    // grey smudge of it where it fell, still and without the white heart.
    for (const c of shining) {
      const p = this.toCanvas(c.pos.x, c.pos.y, cam);
      if (!c.alive) {
        glow(p.x, p.y - lift(0.15), 9 * Math.max(0.6, s), deadGlow(c.def.glow!), (0.18 + 0.22 * dark) * c.opacity, false);
        continue;
      }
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
      const webbed = this.living.state.webs.some((w) => w.holding === c);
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
      const top = at.y - this.topOf(c) * s - 4 * s;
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

  /** The spell in hand (Equip), if it is aimed and its aim is worth showing: in fight mode, in or just after
   *  a fight, or with the pointer on a foe. */
  private get heldAim(): SpellId | null {
    const p = this.player;
    const id = this.hero.heldSpell;
    if (!id || SPELLS[id].target === "self" || p.mount || this.talking || this.menu.open) return null;
    const foe = this.hovered && this.canHit(p, this.hovered, true) && this.hovered.faction !== "neutral";
    return p.armed || p.sinceCombat < 12 || this.attackTarget || foe ? id : null;
  }

  /** While a spell waits for its target, or is in hand in a fight: a ring at the pointer and a line to it, or
   *  for a bolt its line of flight (red where it would strike someone), and a ring under whoever it would strike. */
  private drawAim(cam: Vec2): void {
    const spell = this.aiming?.spell ?? this.heldAim;
    const p = this.player;
    if (!spell || !p.alive) return;
    const def: SpellDef = SPELLS[spell];
    const ctx = this.ctx;
    const s = this.scale;
    const m = this.mouseToWorld(this.input.mouseX, this.input.mouseY);
    ctx.save();
    ctx.lineWidth = Math.max(1.5, 1.5 * s);
    const e = def.effect;
    let victim: Character | null = null;
    if (e.kind === "bolt") {
      const { at: to, mark } = this.aimAt(this.input.mouseX, this.input.mouseY);
      const dir = this.unit({ x: to.x - p.pos.x, y: to.y - p.pos.y });
      const path = this.arrowPath(p, dir, e.range, mark);
      victim = path.victim;
      const a = this.toCanvas(p.pos.x + dir.x * 0.4, p.pos.y + dir.y * 0.4, cam);
      const b = victim?.flying ? this.ringAt(victim, cam) : this.toCanvas(path.end.x, path.end.y, cam);
      ctx.setLineDash([4 * s, 4 * s]);
      ctx.strokeStyle = victim ? "rgba(255, 120, 90, 0.8)" : hexA(def.tint, 0.6);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const hovered = this.pick(this.input.mouseX, this.input.mouseY);
      const beasts = e.kind === "soothe" || e.kind === "befriend";
      const fits = (c: Character) => this.canHit(p, c, true, beasts ? null : hovered) && (!beasts || (!!c.def.animal && !this.npcOf(c)?.who));
      victim = hovered && fits(hovered) ? hovered : this.nearestTarget(m, 1.5, fits);
      const dir = this.unit({ x: m.x - p.pos.x, y: m.y - p.pos.y });
      const a = this.toCanvas(p.pos.x + dir.x * 0.4, p.pos.y + dir.y * 0.4, cam);
      const b = this.toCanvas(m.x, m.y, cam);
      ctx.setLineDash([4 * s, 4 * s]);
      ctx.strokeStyle = victim ? "rgba(255, 120, 90, 0.8)" : hexA(def.tint, 0.6);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const at = this.toCanvas(m.x, m.y, cam);
    ctx.strokeStyle = hexA(def.tint, 0.85);
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, 10 * Math.max(0.7, s), 5 * Math.max(0.7, s), 0, 0, Math.PI * 2);
    ctx.stroke();
    if (victim) {
      const q = this.ringAt(victim, cam);
      const rx = (victim.flying ? Math.max(0.3, victim.radius) : victim.radius) * HALF_W * s * 1.45;
      ctx.strokeStyle = `rgba(255, 90, 60, ${0.7 + 0.3 * Math.sin(this.time * 6)})`;
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, rx, rx / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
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
    // The blanket is the bed's own cloth: its map's `paint`, or the colour it was made in. (The
    // plain bed's undyed wool is one of BLANKET_WOOLS instead.)
    const ownCloth = bed.asset.meta.materials?.cloth;
    const dyed = /[?&]cloth=(\w+)/.exec(bed.asset.id)?.[1] ?? (ownCloth === "wool" ? undefined : ownCloth);
    const wool = (dyed && this.landscape.ground?.ramps[dyed]?.[2]) || BLANKET_WOOLS[seed % BLANKET_WOOLS.length];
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
  onScreen(p: Vec2): boolean {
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
    const owner = bed?.id ? bedOwner(`${this.regionOfProp(bed).id}/${bed.id}`) : null;
    if (owner) {
      this.note({ text: `That is ${personOf(owner).name}'s bed` });
      return;
    }
    // A bed an innkeeper lets (the spare at the Arms) is the player's once rented, for good.
    const key = bed?.id ? `${this.regionOfProp(bed).id}/${bed.id}` : "";
    if (bed?.id && isBunk(bed.id)) {
      this.note({ text: "A bunk, for whoever works here. Your own bed is the better one" });
      return;
    }
    // Whoever has rented at an inn may sleep in any bed of it that nobody has: a traveller's, or the one it lets.
    const inn = key ? Object.entries(INNS).find(([, i]) => i.places.some((pl) => pl.bed === key) || PEOPLE[i.keeper].lets === key) : undefined;
    const rented = !!inn && this.people.lodged(PEOPLE[inn[1].keeper].lets!);
    const held = !!inn && inn[1].places.some((pl, i) => pl.bed === key && holder(this.people, inn[0], i));
    if (held) {
      this.note({ text: "That bed is taken" });
      return;
    }
    if (visitorsBed(key) && !rented) {
      this.note({ text: "That bed is kept for travellers: ask the innkeeper for yours" });
      return;
    }
    // Named by its keeper, though whoever minds the inn while they sleep lets it too.
    const letter = key ? [...Object.values(INNS).map((i) => PEOPLE[i.keeper]), ...Object.values(PEOPLE)].find((def) => def.lets === key) : undefined;
    if (letter && !this.people.lodged(key) && !rented) {
      this.note({ text: `That bed is let by ${letter.name}: rent it first` });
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
    this.trades.stopWork();
    this.endTalk();
    this.shutChest();
    this.playerPath = null;
    this.attackTarget = null;
    this.talkTarget = null;
    this.sleep = { t: 0, woke: false };
  }

  /** The night passes: the clock goes to morning, and the player and party are rested: whole,
   *  and rid of every ailment and everything in force (spells, potions, a meal's good). */
  private wake(): void {
    this.people.clock = wakeClock(this.people.clock);
    this.tendCompany();
    // Here they wake after a death, from now on (riseAgain).
    const by = this.region.toLocal(this.player.pos);
    this.people.bed = { map: this.region.id, at: [by.x, by.y] };
    // Horses left on other maps find their way home in the night.
    const near = [this.region.data.id, ...Object.keys(this.world.index.maps).filter((id) => this.world.placed(id))];
    for (const [id, h] of Object.entries(this.people.horses)) {
      if (!near.includes(h.map) && this.ridden?.horse !== id) delete this.people.horses[id];
    }
    this.uproar.calmAll();
    this.living.resetDays();
    this.hero.sleep();
    this.player.ailments = {};
    this.player.hp = this.player.maxHp;
    this.hero.me = this.hero.maxMe;
    for (const n of this.members) {
      if (!n.c.alive) continue;
      n.kit?.sleep();
      if (n.kit) n.kit.me = n.kit.maxMe;
      n.c.ailments = {};
      n.c.hp = n.c.maxHp;
    }
    this.people.save();
  }

  /** Multiplies the world by the light of the hour, with pools of light round hearths, lit
   *  doorways, and a little round the player so the way stays visible. */
  private drawLight(cam: Vec2): void {
    const hour = hourOf(this.people.clock);
    const interior = !!this.region.data.interior;
    const under = this.region.data.light;
    const sky = under ? this.lightBelow(under) : ambient(hour, interior);
    if (sky.every((v) => v >= 255)) return;
    const dark = under ? 0 : darkness(hour);
    const s = this.scale;
    const m = HALF_W * s * 1.2;  // canvas pixels across a metre of ground, about
    const up = PIXELS_PER_METER * SMOKE_UP * s;
    const lights: Light[] = [];
    for (const prop of this.standingProps()) {
      const fire = fireOf(prop);
      if (!fire) continue;
      const glow = (fire.glow ?? 1) * (prop.state === BANKED ? BANKED_GLOW : 1);
      const mouth = yawOffset(fire.out, 0, prop.variant.yaw);
      const at = this.toCanvas(prop.pos.x + mouth.x, prop.pos.y + mouth.y, cam);
      const seed = prop.pos.x * 3.1 + prop.pos.y * 1.7;
      const flicker = 0.88 + 0.08 * Math.sin(this.time * 7.3 + seed) + 0.04 * Math.sin(this.time * 19.1 + seed * 2);
      lights.push({ x: at.x, y: at.y - fire.height * up, radius: 6.5 * m * flicker * glow, rgb: [255, 170, 90], strength: 0.95 * flicker * glow });
    }
    for (const d of this.world.regions.flatMap((r) => this.litDoorsOf(r))) {
      if (this.locked(d.door)) continue;  // nobody home
      const at = this.toCanvas(d.x, d.y, cam);
      lights.push({ x: at.x, y: at.y - 0.6 * up, radius: 3.2 * m, rgb: [255, 180, 100], strength: 0.75 * dark });
    }
    const p = this.player.pos;
    const at = this.toCanvas(p.x, p.y, cam);
    lights.push({ x: at.x, y: at.y - 0.5 * up, radius: 5 * m, rgb: [150, 150, 170], strength: 0.35 * dark });
    if (under) {
      // Down there the player carries a light, and some things shine.
      lights.push({ x: at.x, y: at.y - 0.7 * up, radius: LANTERN * m, rgb: [255, 208, 150], strength: 0.72 + 0.02 * Math.sin(this.time * 6.1) });
      const reach = Math.hypot(this.canvas.width, this.canvas.height) / 2;
      for (const g of this.region.data.glows ?? []) {
        const q = this.toCanvas(g.at[0], g.at[1], cam);
        if (Math.hypot(q.x - this.canvas.width / 2, q.y - this.canvas.height / 2) > reach + g.reach * m) continue;
        const f = g.flicker ? 0.88 + 0.12 * Math.sin(this.time * 7.7 + g.at[0] * 3.1 + g.at[1]) : 1;
        lights.push({ x: q.x, y: q.y - g.up * up, radius: g.reach * m * f, rgb: g.rgb, strength: 0.75 * f });
      }
    }
    // Spells give light: a bolt in flight, and the Will-o'-Wisp (fading in its last seconds).
    for (const b of this.bolts) {
      const q = this.toCanvas(b.pos.x, b.pos.y, cam);
      lights.push({ x: q.x, y: q.y - (b.height / SMOKE_UP) * 0.5 * up, radius: (b.burst ? 4 : 2.5) * m, rgb: hexRgb(b.color), strength: 0.8 });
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

  /** The light underground where the player is: each part's (CompiledMap.light), the nearer the more. */
  private lightBelow(parts: { at: [number, number]; rgb: [number, number, number] }[]): Rgb {
    const p = this.player.pos;
    const share = parts.map((l) => 1 / (25 + (l.at[0] - p.x) ** 2 + (l.at[1] - p.y) ** 2));
    const all = share.reduce((a, b) => a + b, 0);
    return [0, 1, 2].map((i) => parts.reduce((n, l, k) => n + l.rgb[i] * share[k], 0) / all) as Rgb;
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
    const k = t.phase === "out" ? Math.min(1, t.t / t.fade) : t.phase === "loading" ? 1 : 1 - Math.min(1, t.t / t.fade);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `rgba(0, 0, 0, ${k})`;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }









  outlinedText(text: string, x: number, y: number, color: string, ctx = this.ctx): void {
    ctx.lineWidth = 3 * this.dpr;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // ------------------------------------------------------------ the book

  /** Ends what the player is in the middle of: a conversation, a trade, work, a walk. */
  private breakOff(): void {
    if (this.talking) this.endTalk();
    if (this.shopWindow.open) this.closeShop();
    if (this.giftWindow.open) this.closeGifts();
    if (this.trades.work) this.trades.stopWork();
    this.aiming = null;
    this.playerPath = null;
    this.attackTarget = null;
  }

  /** Sits the player down at the desk of one of their buildings. The game waits meanwhile. */
  private openDesk(desk: Prop): void {
    const room = this.regionOfProp(desk);
    const building = this.people.company.at(room.id);
    if (!building) return;
    this.breakOff();
    this.shutChest();
    this.trading = null;
    this.gatherStore(building, room);
    for (const item of Object.keys(this.people.company.goods([building]))) this.people.journal.item(item);
    this.desk.show(building);
  }

  private closeDesk(): void {
    this.desk.hide();
    this.people.company.seen();
    // A button still held from before must not turn into a move order once play resumes.
    this.mouseHeld = this.input.mouseDown[0];
  }

  /** Sits the player down to something they have set up. The game waits meanwhile, as at the desk. */
  private openWorkshop(prop: Prop, said?: Said): void {
    const room = this.regionOfProp(prop);
    const building = this.people.company.at(room.id);
    if (!building) return;
    this.breakOff();
    this.shutChest();
    this.trading = null;
    this.gatherStore(building, room);
    this.workshop.show(prop, building, said);
  }

  private closeWorkshop(): void {
    this.workshop.hide();
    this.mouseHeld = this.input.mouseDown[0];
  }

  /** May work at an anvil or a bench go on: still the player's, still there, and the tool in hand? */
  canMake(job: Work & { kind: "make" }): boolean {
    const building = this.people.company.at(this.region.id);
    return !!building && this.regionOfProp(job.prop) === this.region && this.workshop.canWork(job.prop, building, job.plan);
  }

  /** The work is done: what came of it. True if another is to follow; else the window is open again. */
  finishMaking(job: Work & { kind: "make" }): boolean {
    const building = this.people.company.at(this.region.id)!;
    const { said, more } = this.workshop.finish(job.prop, building, job.plan);
    if (!said.good) this.note({ text: said.text, color: "#ff7a64" });
    if (job.again && more) return true;
    this.trades.stopWork();
    this.openWorkshop(job.prop, said);
    return false;
  }

  /** Tells the player of a furnace that has done its work: at once if it is on a map placed now (and so near),
   *  or when they come back to it. */
  private watchFurnaces(): void {
    for (const [id, f] of Object.entries(this.people.furnaces)) {
      if (f.told || f.end > this.people.clock || !this.regionById(id.split("/")[0])) continue;
      f.told = true;
      this.note({ text: "The furnace is done", color: "#e8b860" });
    }
  }

  /** Opens the book at a tab, or turns it there. Opening it pauses the game: a conversation, a
   *  trade window or work under way ends first. */
  private openBook(tab: BookTab, sub?: string): void {
    if (this.menu.open || this.transition || this.sleep) return;
    if (!this.book.open) {
      this.breakOff();
      this.watch();
      this.almanac.reset();
    }
    const turned = !this.book.open || this.book.tab !== tab || (sub !== undefined && this.book.sub(tab) !== sub);
    this.islandMap.mapFocus = null;
    this.panel.hideTip();
    this.messages.leave();
    this.book.show(tab, sub);
    if (tab === "messages") this.messages.enter();
    // The map opens on the player (a place asked for, showOnMap, is looked at after).
    if (tab === "map" && turned) this.islandMap.lookAtPlayer();
    const at = this.book.sub(tab);
    if (tab === "party" || at === "bag") this.panel.show(tab === "party" ? "party" : "bag");
    else if (tab === "almanac" || tab === "quests") this.almanac.section(tab);
    else if (at === "pot") {
      if (turned) this.cooking.enter();
    } else if (at) this.almanac.show(at as AlmanacTab);
  }

  /** Shuts the book: an open chest shuts with it, and a companion's kit. */
  /** Opens the map to travel by a wand of travel: the next place clicked there takes the player
   *  to it for one of its charges (IslandMap.mapClick). */
  travelBy(id: string): void {
    if (this.hero.chargesLeft(id) < 1) {
      this.note({ text: `The ${ITEMS[id].name} is spent; it wakes again in time` });
      return;
    }
    if (this.player.mount) {
      this.note({ text: "Get down from the horse first" });
      return;
    }
    this.travelWand = id;
    this.openBook("map");
    this.note({ text: "Choose a place on the map to go to" });
  }

  closeBook(): void {
    if (!this.book.open) return;
    this.travelWand = null;
    this.messages.leave();
    this.book.hide();
    this.panel.hideTip();
    this.shutChest();
    this.trading = null;
    this.islandMap.mapFocus = null;
    // A button still held from before must not turn into a move order once play resumes.
    this.mouseHeld = this.input.mouseDown[0];
  }

  /** Keeps the book's page drawn, and its tabs and the corner icons marked with their news. */
  private updateBook(dt: number): void {
    const people = this.people;
    const party = this.party;
    const log = JSON.stringify([people.quests, Object.keys(people.quests).map((id) => people.progress(id, this.hero))]);
    this.book.mark(
      // The almanac is never marked: there is almost always something new in it.
      { quests: Object.keys(people.quests).length ? log : "" },
      { party: party.members.some((m) => m.owed > 0) },
    );
    this.book.update(this.canvas, !this.menu.open && !this.desk.open && !this.workshop.open);
    if (!this.book.open) return;
    const tab = this.book.tab;
    const sub = this.book.sub();
    if (tab === "party" || sub === "bag") this.panel.update(dt);
    else if (sub === "pot") this.cooking.update();
    else if (tab !== "map") this.almanac.update(dt);
    else {
      this.book.floorMap(this.floorShown);
      if (this.floorShown) this.sewers.draw(this.book.mapCanvas);
      else this.islandMap.drawMap();
    }
  }

  /** The map page shows the floor of the sewers the player is on, unless a place on the island was asked for,
   *  or a wand is to choose one. */
  private get floorShown(): boolean {
    return !!this.sewers.floor && !this.islandMap.mapFocus && !this.travelWand;
  }


  /** Where a point is, for the journal (in the map's own metres, as the journal keeps it). */
  placeOf(pos: Vec2): Place {
    const interior = !!this.region.data.interior;
    // Across a seam, the map the point is in.
    const r = interior ? this.region : (this.world.regionAt(pos.x, pos.y) ?? this.region);
    const l = r.toLocal(pos);
    // Every floor of the sewers is one place.
    if (r.data.sewer) return { map: SEWERS.place, mapName: SEWERS.name, area: "", at: [0, 0] };
    return {
      map: r.data.id, mapName: r === this.region ? this.mapName : r.data.name, area: interior ? "" : areaOf(l.x, l.y, r.size),
      at: [Math.round(l.x), Math.round(l.y)],
    };
  }

  private placeText(pos: Vec2): string {
    const p = this.placeOf(pos);
    return p.area ? `${p.area} of ${p.mapName}` : p.mapName;
  }

  /** Writes down who and what is on screen (named at first sight), and what is carried. */
  private watch(): void {
    if (!this.world.here || !this.player) return;
    const j = this.people.journal;
    // The ground about the player, for the island map (explored.ts); a save from before it was
    // kept starts with every stretch of country the journal has a place in.
    if (j.explored.needsSeed) this.seedExplored();
    if (this.world.index.maps[this.region.data.id] && !this.region.data.interior) {
      j.explored.see(this.player.pos.x, this.player.pos.y);
      if (j.charted.includes(this.region.data.id)) j.charted = j.charted.filter((m) => m !== this.region.data.id);
    }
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
      } else if (!this.under(c)) {
        j.seeCreature(n.key, n.variant, this.placeOf(c.pos));
        if (c.def.deep) j.saw(n.key, "deep");
        this.pictures.set(`c:${n.key}/${n.variant}`, [c.anim.sheet]);
        // A wisp seen leading the player on (ai.ts, lure).
        if (n.brain instanceof Brain && n.brain.mode === "lure") j.saw(n.key, "lure");
      }
    }
    // Plants that can be foraged, near enough to know them.
    const me = this.player.pos;
    for (const list of this.world.regions.flatMap((r) => { const f = this.trades.forageOf(r); return [f.plants, f.bushes]; })) {
      for (const prop of list.values()) {
        if (Math.abs(prop.pos.x - me.x) > PLANT_KNOW || Math.abs(prop.pos.y - me.y) > PLANT_KNOW) continue;
        if (Math.hypot(prop.pos.x - me.x, prop.pos.y - me.y) <= PLANT_KNOW) j.seePlant(prop.asset.meta.name, this.placeOf(prop.pos));
      }
    }
    for (const prop of this.screenProps()) {
      if (prop.rock && Math.hypot(prop.pos.x - me.x, prop.pos.y - me.y) <= PLANT_KNOW) j.seeRock(prop.rock.kind, this.placeOf(prop.pos));
    }
    for (const s of [...this.hero.bag, ...this.hero.arrows]) if (s) j.item(s.id);
    for (const id of Object.values(this.hero.worn)) if (id) j.item(id);
  }

  /** A plant's picture for the almanac: the first unpicked variant of the landscape prop of
   *  that name. A rock's, by "rock:<kind>". */
  private plantArt(name: string): { image: CanvasImageSource; x: number; y: number; w: number; h: number } | null {
    const rock = /^rock:(.*)$/.exec(name)?.[1];
    const asset = rock ? assetOf(this.landscape, rockAsset(rock)) : Object.values(this.landscape.assets).find((a) => a.meta.name === name);
    if (!asset) return null;
    const v = asset.meta.variants[baseVariants(asset.meta)[0] ?? 0];
    const from = v && pictureOf(asset, v);
    return from ? { ...from, w: v.w, h: v.h } : null;
  }

  /** People being dressed to be drawn in the almanac, until their layers have come (picture). */
  private portraits = new Map<string, Animator>();

  /** People drawn on their character sheets (kitsheet.ts), dressed as their gear changes. */
  private figures = new Map<string, { anim: Animator; outfit: Outfit }>();

  /** Someone as they are dressed now, about or not: null until their sheet has come. */
  private figure(id: string): Figure | null {
    const def = personOf(id);
    const kind = bodyOf(def);
    const sheet = this.sheets[kind];
    if (!sheet) {
      if (SHEETS[kind]) this.sheet(kind).catch(() => {});
      return null;
    }
    const kit = this.party.kit(id);
    let f = this.figures.get(id);
    if (!f) {
      if (def.companion?.plain && !this.dressedIn(kind, coloursOf(def))) return null;
      const own = def.companion?.plain && this.sheetIn(kind, coloursOf(def));
      this.figures.set(id, (f = { anim: new Animator(own || sheet), outfit: newOutfit(own) }));
    }
    const base = f.outfit.own ?? sheet;
    if (!f.outfit.own) this.recolourBody(f.anim, base, kit, f.outfit);
    this.dressLayers(f.anim, base, kit.layers(), f.outfit);
    return { sheets: [f.anim.sheet, ...f.anim.layers], state: WEAPONS[kit.weapon].states.idle ?? "idle" };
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
    // Someone who can join the party, not seen since the game was loaded: in what they wear, once
    // the layers of it have come.
    const comp = person ? personOf(person)?.companion : undefined;
    if (comp && !comp.plain) {
      let anim = this.portraits.get(person!);
      if (!anim) {
        const kit = this.people.kits[person!] ?? Object.assign(new Hero(), { worn: { ...comp.worn } });
        kit.base = comp.look;
        const o = newOutfit();
        this.portraits.set(person!, (anim = new Animator(this.sheets[kind]!)));
        this.recolourBody(anim, this.sheets[kind]!, kit, o);
        this.dressLayers(anim, this.sheets[kind]!, kit.layers(), o);
      }
      if (!anim.layers.length) return null;
      this.portraits.delete(person!);
      this.pictures.set(`p:${person}`, [anim.sheet, ...anim.layers]);
      return [anim.sheet, ...anim.layers];
    }
    return this.dressedIn(kind, variant) ? [this.sheetIn(kind, variant)] : null;
  }

  /** A save from before the island map was explored (explored.ts): every outdoor map the journal
   *  has a place in (a room's, the map its door is on), and the player's own, counted explored. */
  private seedExplored(): void {
    const j = this.people.journal;
    j.explored.needsSeed = false;
    const index = this.world.index;
    const places = index.places ?? {};
    const seen = new Set<string>([this.region.data.id]);
    for (const p of Object.values(j.people)) seen.add(p.place.map);
    for (const c of Object.values(j.creatures)) for (const m of Object.keys(c?.places ?? {})) seen.add(m);
    for (const p of Object.values(j.plants)) for (const m of Object.keys(p.places)) seen.add(m);
    for (const p of Object.values(j.rocks)) for (const m of Object.keys(p.places)) seen.add(m);
    for (const w of Object.keys(j.waters)) seen.add(w.split("/")[0]);
    for (const id of seen) {
      const m = index.maps[id] ?? index.maps[(places[id] && outdoorMap(places, id)) ?? ""];
      if (m) j.explored.seeSquare(m.origin[0], m.origin[1], m.size);
    }
  }

  /** Development only (F9 on the dev server, or `game.revealAlmanac()` in the console): every
   *  person, creature, plant, item, recipe and lore into the journal (reveal.ts), and the whole
   *  island map explored. */
  async revealAlmanac(): Promise<void> {
    const index = this.world.index;
    for (const m of Object.values(index.maps)) this.people.journal.explored.seeSquare(m.origin[0], m.origin[1], m.size);
    const ids = [...new Set([...Object.keys(index.maps), ...Object.keys(index.places ?? {})])].filter((id) => id !== SEWERS.place);
    const maps = (await Promise.all(ids.map((id) => this.fetchMap(id).then((t) => JSON.parse(t) as CompiledMap).catch(() => null))))
      .filter((m): m is CompiledMap => !!m)
      .map((m) => ({ id: m.id, name: m.name, size: m.size, interior: m.interior, spawns: m.spawns }));
    revealAll(this.people.journal, maps, index.places ?? {});
    if (this.player) this.floaters.push({ pos: { ...this.player.pos }, text: "Almanac revealed", color: "#9fe0ff", t: 0, big: true });
  }

  // ------------------------------------------------------------ saving

  private async slots(): Promise<SlotInfo[]> {
    const notes = await readRecords<SlotNote>(Array.from({ length: SLOTS }, (_, i) => slotNoteKey(i)));
    return notes.map((s) => (s ? { name: s.name, summary: s.summary, savedAt: s.savedAt, stale: s.version !== SAVE_VERSION } : { summary: null }));
  }

  /** A save's name when the player gives none: who and where. */
  private defaultSaveName(): string {
    return `${this.hero.name} at ${this.mapName}`;
  }

  /** Saves the game to a slot; whether it was kept. */
  private saveSlot(slot: number, name: string): Promise<boolean> {
    this.living.noteAll();
    const snapshot: Snapshot = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      name,
      map: this.region.data.id,
      mapName: this.mapName,
      pos: { ...this.player.pos },
      hp: this.player.alive ? this.player.hp : this.player.maxHp,
      hero: this.hero.toJSON(),
      chests: this.chests.toJSON(),
      states: this.saved,
      people: this.people.toJSON(),
    };
    const note: SlotNote = {
      version: SAVE_VERSION, savedAt: snapshot.savedAt, name, summary: `Level ${this.hero.level} ${this.hero.name} · ${this.mapName}`,
    };
    return writeRecords({ [slotKey(slot)]: snapshot, [slotNoteKey(slot)]: note });
  }

  /** Loads a slot's game; whether there was one to load. */
  private async loadSlot(slot: number): Promise<boolean> {
    const [s] = await readRecords<Snapshot>([slotKey(slot)]);
    const hero = s && Hero.from(s.hero);
    if (!s || !hero) return false;
    this.restore(hero, Chests.from(s.chests), People.from(s.people), s.states, s.map, s.pos, s.hp);
    return true;
  }

  /** The menu as the game starts: Continue (or Play, for a first game), load, new, help. */
  showTitle(returning: boolean): void {
    this.menu.show({ returning });
  }

  /** Back to the start, with a new character, chests as defined and gates as built. */
  private newGame(): void {
    this.restore(Hero.fresh(), new Chests(), new People(), {}, this.world.index.start.map, null, null);
  }

  /** Replaces the game in progress (and its autosave) and puts the player in a map. */
  private restore(
    hero: Hero, chests: Chests, people: People, states: Snapshot["states"], map: string, pos: Vec2 | null, hp: number | null,
  ): void {
    this.endTalk();
    this.ask.hide();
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
    this.portraits.clear();
    this.figures.clear();
    this.roomsChanged();
    this.worldStale = true;  // the game left behind's maps are not this one's (loadMap)
    this.outside = null;
    this.closeBook();
    this.book.forget();
    this.saved = states;
    this.shutChest();
    this.heroSaved = "";
    this.saveHero();
    this.chests.save();
    this.saveStates();
    // A save's position is in world metres; a map is loaded at a point in its own.
    const origin = this.world.index.maps[map]?.origin;
    const arrival = pos && origin ? { x: pos.x - origin[0], y: pos.y - origin[1] } : pos;
    this.changeMap(map, arrival, () => {
      this.spawnPlayer(this.world.nearestClear(pos ?? this.region.spawn, 0.4));
      if (hp !== null) this.player.hp = Math.min(hp, this.player.maxHp);
      this.saveWhere();
    });
  }

  /** Notes where the player is, for Continue. */
  saveWhere(): void {
    if (!this.player || !this.world.here) return;
    const where: Where = { version: SAVE_VERSION, map: this.region.data.id, pos: { ...this.player.pos } };
    void writeRecords({ [AUTOSAVE.where]: where });
  }

  /** Where Continue carries on: the map the game in progress was last in, and the point in
   *  that map's own metres (as loadMap takes it), if it was noted and the map is still there. */
  lastWhere(): { map: string; arrival: Vec2 } | null {
    const where = autosaved<Where>(AUTOSAVE.where);
    if (!where || where.version !== SAVE_VERSION) return null;
    const index = this.world.index;
    const origin = index.maps[where.map]?.origin;
    if (origin) return { map: where.map, arrival: { x: where.pos.x - origin[0], y: where.pos.y - origin[1] } };
    if (index.places?.[placeId(where.map)]) return { map: where.map, arrival: where.pos };
    return null;
  }

  // ------------------------------------------------------------ character sheet

  /** A line floating up over the player (level ups, loot, messages from the panel), kept to be read again
   *  (messages.ts). */
  note(n: Note): void {
    keepMessage(this.people.messages, this.people.clock, n);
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
  syncHero(): void {
    this.hero.tidy();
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
  dress(c: Character, kit: Hero, o: Outfit): void {
    this.arm(c, kit, o);
    // The weapon's skill quickens its attack (from its kind's pace), and a potion of swiftness the legs.
    const rate = kit.attackRate * (WEAPONS[kit.weapon].pace ?? 1);
    const legs = kit.swiftness;
    const boost: Record<string, number> = { [c.attack.state]: rate };
    // The same shot loosed crouched (character.ts, STALK) is as quick.
    if (c.attack.state === "shoot") boost[STALK.shoot] = rate;
    if (legs !== 1) for (const s of Object.keys(c.anim.sheet.meta.move_speed_world_units_per_s ?? {})) boost[s] = legs;
    if (JSON.stringify(boost) !== JSON.stringify(c.anim.boost)) c.anim.boost = boost;
    const base = o.own ?? this.sheets[c.def.sheet]!;
    if (!o.own) this.recolourBody(c.anim, base, kit, o);
    this.dressLayers(c.anim, base, this.layersFor(c, kit), o);
  }

  /** Gives a character the attack and animations of the weapon in hand, when it changes: an
   *  axe chops, a staff is held in both hands, a bow shoots. A guard already showing turns
   *  into the new weapon's guard. */
  private arm(p: Character, kit: Hero, o: Outfit): void {
    const kind = kit.weapon;
    const key = `${kind}|${kit.shoots}|${kit.gear.main ?? ""}`;
    if (key === o.weapon) return;
    o.weapon = key;
    const guarding = Object.values(WEAPONS).some((w) => p.anim.state === (w.states.guard ?? "guard"));
    // A charged staff or wand shoots from as far as a bow (how near a clicked target the player
    // walks before loosing), and looses at once as one does; spent, it is swung as usual.
    let base = kit.charged && kit.shoots ? { ...WEAPONS[kind].attack, range: WEAPONS.bow.attack.range, atOnce: true } : WEAPONS[kind].attack;
    // A weapon's magic may carry its reach further or cut through more than one (gear.ts).
    const edge = kit.edge;
    if (edge && !WEAPONS[kind].shot && (edge.hits || edge.reach)) base = { ...base, hits: edge.hits ?? base.hits, range: base.range + (edge.reach ?? 0) };
    p.attack = p === this.player ? base : { ...base, cooldown: 0.35, atOnce: false };
    p.anim.alias = WEAPONS[kind].states;
    if (guarding) p.anim.set("guard");
  }

  /** Recolours a character's sheet for the gear worn (and their own colours), when it changes. */
  /** Recolours a base sheet (the explorer's, the rider's, another adventurer's) for a kit's looks, onto `anim`. */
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
    if (c === this.player ? this.trades.work?.kind !== "fish" : !this.live.fishes(c)) return worn;
    const weapon = ITEMS[kit.gear.main ?? ""]?.layer;
    return [...worn.filter((w) => w.layer !== weapon), { layer: "rod" }];
  }

  /**
   * Loads (once) and recolours the gear layers worn, then draws the player with them: one layer
   * as it is, several merged into one sheet by depth (layers.ts), so a shield shows in front of
   * or behind a mail shirt as it should.
   */
  private dressLayers(anim: Animator, base: SpriteSheet, worn: { layer: string; look?: Look }[], o: Outfit): void {
    // Not every adventurer's sheet has a cape to wear.
    worn = worn.filter((w) => (w.layer !== CAPE_LAYER && !o.own) || base.meta.layers?.[w.layer]);
    const key = `${base.meta.image}|${JSON.stringify(worn)}`;
    if (key === o.layers) return;
    o.layers = key;
    // (Later changes keep what was worn until the new is in.)
    if (!anim.layers.length && worn.length) anim.undressed = true;
    const names = base.meta.layers ?? {};
    const parts = worn.map(async (w): Promise<DepthLayer | null> => {
      const file = names[w.layer];
      const id = `${file}|${JSON.stringify(w.look ?? {})}`;
      const ready = this.layerSheets.get(id);
      if (ready) {
        this.layerSheets.delete(id);  // put back as the most recent
        this.layerSheets.set(id, ready);
        return ready;
      }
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
      while (this.layerSheets.size > LAYER_CACHE) this.layerSheets.delete(this.layerSheets.keys().next().value!);
      return part;
    });
    Promise.all(parts)
      .then((loaded) => {
        // Only if the outfit is still the one this was loading for.
        if (o.layers !== key) return;
        anim.undressed = false;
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
      .catch((err) => {
        console.error(err);
        if (o.layers === key) anim.undressed = false;
      });
  }

  // ---------------------------------------------------------------- riding

  /** Up on a horse: it leaves the map's NPCs and carries the player (Character.mount), drawn
   *  under the rider sheet in the player's gear. Any weapon is put away. */
  private mountUp(npc: Npc): void {
    const p = this.player;
    if (!this.riderSheet || p.mount) return;
    this.trades.stopWork();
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
      const at = npc.c.pos;
      this.people.horses[npc.horse] ??= {
        kind: npc.key, map: this.region.data.id, x: at.x, y: at.y, left: this.people.clock,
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
   *  stands (on the player's map, grazing about there), or goes home if near its stable. */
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
    npc.region = this.region.id;  // left on this map: it belongs to it until it goes home
    if (npc.brain instanceof AnimalBrain) npc.brain.home = { ...p.pos };
    const h = npc.horse ? this.people.horses[npc.horse] : undefined;
    if (h && npc.horse) {
      // Got down near its spawn, it is home; anywhere else it stays where it was left.
      const here = this.region.data.id;
      const homeMap = npc.horse.slice(0, npc.horse.lastIndexOf("/"));
      const stable = npc.stable;
      if (stable && Math.hypot(p.pos.x - stable.x, p.pos.y - stable.y) < HOME_NEAR) {
        delete this.people.horses[npc.horse];
        npc.slot = npc.horse.slice(homeMap.length + 1);
        npc.region = homeMap;
        npc.home = { ...stable };
        if (npc.brain instanceof AnimalBrain) {
          npc.brain.home = { ...stable };
          npc.brain.keep = npc.keep = this.living.spawnKeep(npc.slot);
        }
      } else {
        Object.assign(h, { map: here, x: p.pos.x, y: p.pos.y, left: this.people.clock, hp: undefined });
        npc.slot = homeMap === here ? npc.horse.slice(homeMap.length + 1) : undefined;
        if (npc.brain instanceof AnimalBrain) npc.brain.keep = npc.keep = this.living.strayKeep(h, npc.keep?.acts);
      }
    }
    this.npcs.push(npc);
    p.pos = this.world.nearestClear({ x: p.pos.x + ahead.y * 0.9, y: p.pos.y - ahead.x * 0.9 }, p.radius);
    if (p.alive) p.anim.set("idle");
  }



















  /** Takes what a body carries (Game.loot) into the purse and bag; what the bag has no room
   *  for stays on it. */
  takeLoot(c: Character): void {
    const l = this.loot.get(c);
    if (!l) return;
    const h = this.hero;
    if (l.coins) {
      h.coins += l.coins;
      this.note({ text: `+${l.coins} copper`, color: "#e0a070" });
      l.coins = 0;
    }
    const left: string[] = [];
    for (const id of l.items) {
      if (h.add(id)) {
        this.note({ text: ITEMS[id].name, color: "#ecd27a" });
        this.people.journal.item(id, `Loot: ${c.def.name}`);
      } else left.push(id);
    }
    if (left.length) this.note({ text: `No room for ${left.map((id) => ITEMS[id].name).join(", ")}`, color: "#ff7a64" });
    if (left.length) l.items = left;
    else this.loot.delete(c);
    this.syncHero();
  }

  /** Puts goods in the bag with a note; false when the bag is full. */
  take(id: string, qty = 1, source?: string): boolean {
    const n = this.hero.add(id, qty);
    if (n && source) this.people.journal.item(id, source, n);
    if (n) this.note({ text: counted(id, n), color: "#ecd27a" });
    if (n < qty) {
      this.note({ text: "Bag is full", color: "#ff7a64" });
      return false;
    }
    return true;
  }























  practise(skill: Parameters<Hero["practise"]>[0], amount: number): void {
    const up = this.hero.practise(skill, amount);
    if (!up) return;
    this.note(up);
    this.syncHero();
  }

  /** XP for a kill, at once; its coins and loot are left on the body (Game.loot). */
  private onKill(c: Character): void {
    const h = this.hero;
    h.kills++;
    for (const n of this.people.killed(c.def.sheet)) this.note(n);
    this.people.save();
    for (const n of h.gainXp(Math.round(c.def.xp * (c.might?.xp ?? 1) * (1 + (h.charm.xp ?? 0))))) this.note(n);
    const loot = c.def.loot;
    let coins = 0;
    if (loot?.coins) {
      const [lo, hi] = loot.coins;
      coins = Math.max(0, Math.round((lo + Math.floor(this.rng() * (hi - lo + 1))) * (1 + (h.charm.gold ?? 0))));
    }
    const items = (loot?.items ?? []).filter(([, chance]) => this.rng() < chance).map(([id]) => id);
    if (coins || items.length) this.loot.set(c, { coins, items });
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

  /** The chips under the party (drawHud): what is in force on the player, with what each does. */
  private hudChips(): { label: string; title: string; lines: string[]; tint: string; left: number; warn: number; square?: boolean; bad?: boolean; spell?: boolean; right?: string }[] {
    const h = this.hero;
    const p = this.player;
    const chips: ReturnType<Game["hudChips"]> = [];
    // A charged staff or wand in hand first: its charges left, in place of a time.
    const charged = h.charged;
    if (charged) {
      const id = h.worn.main!;
      const left = h.chargesLeft(id);
      const st = h.charges[id];
      const lines = [`Shoots ${SPELLS[charged.spell].name}: ${left} of ${charged.charges} charges left`];
      if (st && st.left < charged.charges) {
        lines.push(st.idle < charged.rest ? `Starts to regain charges once left unused for ${Math.ceil(charged.rest - st.idle)}s more`
          : `Regaining: the next charge in ${Math.ceil((1 - (st.left % 1)) * charged.recharge)}s`);
      }
      chips.push({ label: ITEMS[id].name, title: ITEMS[id].name, lines, tint: left ? SPELLS[charged.spell].tint : "#8a7a64", left: Infinity, warn: 0, spell: true, right: `✦${left}/${charged.charges}` });
    }
    for (const b of Object.values(h.potions)) {
      const def = ITEMS[b.id];
      if (b.left <= 0 || !def?.draught) continue;
      chips.push({ label: def.draught.short, title: def.name, lines: [draughtText(def)], tint: def.tint ?? "#e0c070", left: b.left, warn: 10, square: true });
    }
    const fed = h.fedDef;
    if (fed && h.fed) {
      const name = ITEMS[h.fed.id]?.name ?? "Well fed";
      chips.push({ label: name, title: `Well fed: ${name}`, lines: charmLines(fed, SKILLS), tint: "#e0c070", left: h.fed.left, warn: 10 });
    }
    if (h.meals.length) {
      // Food still mending, all in one chip: the HP (or ME) still to come.
      const left = Math.max(...h.meals.map((m) => m.left));
      const lines = [`Mends ${h.mealRegen.toFixed(1)} HP a second: ${Math.round(h.mealLeft)} HP still to come`];
      if (h.mealMe) lines.push(`Gives back ${h.mealMe.toFixed(1)} ME a second`);
      const eaten = h.meals.map((m) => (m.id && ITEMS[m.id] ? ITEMS[m.id].name : "A meal")).join(", ");
      const me = Math.round(h.meals.reduce((n, m) => n + (m.me ?? 0) * m.left, 0));
      const label = h.mealLeft >= 1 ? `+${Math.round(h.mealLeft)} HP` : `+${me} ME`;
      chips.push({ label, title: "Mending", lines: [...lines, `From: ${eaten}`], tint: "#7fdc6a", left, warn: 3 });
    }
    if (h.bait && h.bait.left > 0) {
      const name = ITEMS[h.bait.id]?.name ?? "Bait";
      chips.push({ label: `Baited +${h.bait.level}`, title: name, lines: [`Fishing +${h.bait.level} while it lasts`], tint: "#9fc8d8", left: h.bait.left, warn: 5 });
    }
    for (const [id, f] of Object.entries(this.people.furnaces)) {
      const hours = f.end - this.people.clock;
      const room = this.people.company.at(id.split("/")[0]);
      const makes = [...Object.entries(f.made).map(([i, n]) => counted(i, n)), ...(f.coins ? [coinText(f.coins)] : [])].join(", ");
      chips.push({
        label: "Furnace", title: room ? `The furnace at ${BUILDINGS[room].name}` : "Your furnace", tint: "#e8925a", warn: 0,
        lines: [`${hours > 0 ? `${hoursText(hours)} to go` : "Done: go and empty it"}: ${makes}`],
        ...(hours > 0 ? { left: (hours * DAY_SECONDS) / 24 } : { left: Infinity, right: "done" }),
      });
    }
    for (const a of p.ailing) {
      chips.push({ label: AILMENTS[a].name, title: AILMENTS[a].name, lines: [AILMENTS[a].text], tint: AILMENTS[a].tint, left: p.ailments[a]!.seconds, warn: 2, bad: true });
    }
    for (const b of h.blessings) {
      const def = SPELLS[b.spell];
      chips.push({ label: def.name, title: def.name, lines: charmLines(b.charm, SKILLS), tint: def.tint, left: b.left, warn: 5, spell: true });
    }
    return chips;
  }

  /** What a chip under the party does, in a box beside the chips (drawHud). */
  private drawChipTip(c: { title: string; lines: string[]; tint: string }, x: number, y: number, viewH: number): void {
    const ctx = this.ctx;
    ctx.font = "11px monospace";
    const width = 260;
    const wrap = (text: string): string[] => {
      const out: string[] = [];
      let line = "";
      for (const w of text.split(" ")) {
        const next = line ? `${line} ${w}` : w;
        if (line && ctx.measureText(next).width > width - 16) {
          out.push(line);
          line = w;
        } else line = next;
      }
      if (line) out.push(line);
      return out;
    };
    const body = c.lines.flatMap(wrap);
    const h = 24 + body.length * 14 + 4;
    const top = Math.max(4, Math.min(y, viewH - h - 4));
    ctx.fillStyle = "rgba(10,14,20,0.88)";
    ctx.fillRect(x, top, width, h);
    ctx.strokeStyle = c.tint;
    ctx.strokeRect(x + 0.5, top + 0.5, width - 1, h - 1);
    ctx.font = "bold 11px monospace";
    ctx.fillStyle = c.tint;
    ctx.fillText(c.title, x + 8, top + 16);
    ctx.font = "11px monospace";
    ctx.fillStyle = "#e8e0c8";
    body.forEach((l, i) => ctx.fillText(l, x + 8, top + 32 + i * 14));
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
    // The time, right-aligned; paler at night.
    const night = darkness(hourOf(this.people.clock)) > 0.5;
    ctx.textAlign = "right";
    ctx.fillStyle = night ? "#9fb0d8" : "#e6cf8e";
    ctx.fillText(hudClockText(this.people.clock), 230, 84);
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
      // Their first name, as much of it as there is room for.
      ctx.fillText((personOf(m.id)?.name ?? m.id).split(" ")[0].slice(0, 9), 20, y + 14);
      ctx.fillStyle = "#3b0d0d";
      ctx.fillRect(92, y + 6, 138, 8);
      if (n) {
        ctx.fillStyle = n.c.alive ? "#a9c77a" : "#5a4a3a";
        ctx.fillRect(92, y + 6, Math.round((138 * Math.max(0, n.c.hp)) / n.c.maxHp), 8);
      }
      if (m.owed > 0) {
        ctx.fillStyle = "#ecd27a";
        ctx.fillText("!", 82, y + 14);
      }
    });

    // What is in force on the player under the party, a chip each with the time left: potions,
    // a good meal, food still mending, bait, ailments and spells. Hovering on a chip shows what
    // it does.
    const chips = this.hudChips();
    const top = 20 + HUD_H + this.party.members.length * 24;
    let shown: (typeof chips)[number] | null = null;
    let shownY = 0;
    chips.forEach((c, i) => {
      const x = 12 + (i % 2) * 116;
      const y = top + Math.floor(i / 2) * 22;
      if (this.input.mouseX >= x && this.input.mouseX < x + 112 && this.input.mouseY >= y && this.input.mouseY < y + 18) {
        shown = c;
        shownY = y;
      }
      ctx.fillStyle = c.bad ? "rgba(40,10,10,0.7)" : c.spell ? "rgba(14,10,24,0.65)" : "rgba(10,14,20,0.6)";
      ctx.fillRect(x, y, 112, 18);
      ctx.fillStyle = c.tint;
      ctx.globalAlpha = c.left < c.warn && Math.floor(this.time * (c.bad ? 4 : 3)) % 2 === 0 ? 0.4 : 1;
      if (c.square) ctx.fillRect(x + 4, y + 5, 8, 8);
      else {
        ctx.beginPath();
        ctx.arc(x + 8, y + 9, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = "10px monospace";
      // The name, cut short to leave room for the time left.
      const secs = c.right ?? (c.left >= 60 ? `${Math.ceil(c.left / 60)}m` : `${Math.ceil(c.left)}s`);
      const room = Math.floor((92 - ctx.measureText(secs).width - 6) / ctx.measureText("M").width);
      ctx.fillText(c.label.length > room ? `${c.label.slice(0, room - 1)}…` : c.label, x + 16, y + 13);
      ctx.textAlign = "right";
      ctx.fillStyle = "#cdb98e";
      ctx.fillText(secs, x + 108, y + 13);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    });
    if (shown) this.drawChipTip(shown, 12 + 232 + 4, shownY, viewH);

    if (this.showHelp) {
      const lines = [...CONTROLS.map(([keys, action]) => `${keys.padEnd(14)} ${action}`), "", `Odos version ${version}`];
      const h = lines.length * 15 + 12;
      const y0 = Math.max(12, viewH - h - 76);  // above the hotbar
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
          ctx.fillText(`${coinText(lose)} of your purse will be gone`, viewW / 2, viewH / 2 + 52);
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

/** Seconds someone gestures (the talk state) while saying a line. */
function speakTime(text: string): number {
  return Math.min(5, Math.max(1.2, text.length * 0.045));
}

/** A placed chest with an id: it opens, and holds items (see Chests in rpg.ts). */
export function isChest(prop: Prop): boolean {
  return !!prop.id && prop.asset.meta.furniture === "chest";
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
export function isBed(prop: Prop): boolean {
  return prop.asset.meta.furniture === "bed";
}

/** A "#rrggbb" colour as [r, g, b]. */
function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** A shining creature's light gone dull in death: darkened and drained toward ash grey. */
function deadGlow(hex: string): string {
  const [r, g, b] = hexRgb(hex);
  const ash = (v: number, grey: number) => Math.round((v * 0.35 + grey * 0.65) * 0.55);
  const grey = (r + g + b) / 3;
  return `#${[ash(r, grey), ash(g, grey), ash(b, grey)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** A "#rrggbb" colour at an opacity, for canvas styles. */
function hexA(hex: string, alpha: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}
