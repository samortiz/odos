// Conversation: each person's talk is a graph of nodes. A node is what they say (lines chosen
// by condition) and the answers the player can give; an answer leads to another node, may
// change things (opinion, flags, items, coins), and may be shown only when its condition
// holds. Where a conversation starts depends on what the person remembers: whether you have
// met, what was said before (flags), and how much they like you (opinion).
//
// People (below) is that memory, saved with the game: per person an opinion, flags, how many
// times you have talked, and whether they are dead; and for the whole world, flags any person
// can see (news that gets around) and kill counts by kind. The people and their graphs are in
// src/people/.

import type { TownArm, TownRank } from "./data/uproar";
import type { CompanionDef, MemberState, Terms, Wergild, WorkDef } from "./party";
import { workerDef } from "./hiring";
import type { GiftMatch, GiftTaste, Reaction } from "./gifts";
import type { ShopDef } from "./market";
import type { Stranger } from "./strangers";
import type { Message } from "./messages";
import { Journal, type JournalData } from "./journal";
import { START_HOUR, hourOf, weekdayOf } from "./daytime";
import type { Stop } from "./schedule";
import { over, type QuestState } from "./quests";
import { QUESTS } from "./data/quests";
import { DEFS } from "./data/creatures";
import type { CharacterDef, DamageKind, SheetKey } from "./defs";
import { beginWork, isImprovement, workBar, workTerms } from "./company/works";
import { BUILDERS, BUILDINGS, WORKS } from "./data/company";
import { Fished, type FishedData } from "./fished";
import { Company, type CompanyData } from "./company/company";
import { ITEMS, counted, Hero, type HeroData, type Note, SAVE_VERSION, SKILLS, type SkillId, type Tool, coinText, gain } from "./rpg";
import { type SpellId } from "./magic";
import { SPELLS } from "./data/spells";
import { HINTS } from "./data/potion_recipes";
import { INNS } from "./data/hirelings";
import { TRADE } from "./data/skills";
import { teachRecipe, teachable, teachesKey } from "./recipes";
import { CHARTS } from "./data/charts";
import { FloorSeen, type SewerState, freshSewer } from "./sewermap";
import type { Furnace } from "./smelt";
import { AUTOSAVE, autosaved, writeRecords } from "./storage";

// ------------------------------------------------------------------ the graph

/** One flag or several (all of them). */
export type Flags = string | string[];
/** An item id, or an item id and a count. */
export type ItemQty = string | [id: string, qty: number];

/** Every field given must hold. Person flags are this person's memory; world flags are shared. */
export interface Cond {
  /** Talked before (any earlier conversation). */
  met?: boolean;
  /** Opinion at least this. */
  opinion?: number;
  /** Opinion below this. */
  below?: number;
  /** Person flags all set. */
  flag?: Flags;
  /** Person flags none set. */
  not?: Flags;
  /** World flags all set. */
  world?: Flags;
  /** World flags none set. */
  notWorld?: Flags;
  /** The player has a building with a free bunk, to take someone on at (true), or not (false). */
  employer?: boolean;
  /** This building of the player's (data/company.ts) has a free bunk. */
  bunk?: string;
  /** This person works for the player's company (true) or not (false). */
  employed?: boolean;
  /** They are out at work for the player just now. */
  abroad?: boolean;
  /** The player has been down to this level of the sewers, or deeper. */
  sewer?: number;
  /** Someone else (a person id) works for the player's company. */
  hired?: string;
  /** They are waiting at an inn about the player's notice (company/notices.ts). */
  applicant?: boolean;
  /** A building (data/company.ts) is the player's (true) or still for sale (false). */
  owns?: [building: string, owned: boolean];
  /** The player has some building (true), or none (false). */
  owner?: boolean;
  /** This building of the player's has been made larger (true), or not (false). */
  larger?: [building: string, done: boolean];
  /** The player carries the item (and as many). */
  has?: ItemQty;
  /** The player carries none of the item. */
  lacks?: string;
  /** The player's purse holds at least this many copper. */
  coins?: number;
  level?: number;
  /** The player has a weapon drawn (true) or sheathed (false). */
  armed?: boolean;
  /** Earlier conversations with this person, at least. */
  talks?: number;
  /** The player has killed at least n of a kind (defs.ts key), anywhere. */
  killed?: [kind: string, n: number];
  /** A quest (quests.ts) is at this step ("done": finished). */
  quest?: [id: string, step: string];
  /** A quest has not been started. */
  noQuest?: string;
  /** A quest's current step has its kills, or the player carries what it asks for. */
  questReady?: string;
  /** This person is in the player's party (true) or not (false). */
  party?: boolean;
  /** The player knows a recipe that makes this (true) or not (false): "potion_embers",
   *  "hunters_stew" (recipes.ts); any recipe for a potion, at any strength, counts; a written
   *  regular or strong one ("potion_embers_strong") only itself. */
  recipe?: [what: string, known: boolean];
  /** The player knows a skill (true) or not (false); trades start unknown until taught. */
  knows?: [skill: SkillId, known: boolean];
  /** The player's skill is at least this level. */
  skill?: [skill: SkillId, level: number];
  /** The player's skill is below this level (a lesson that would still teach them something). */
  skillUnder?: [skill: SkillId, level: number];
  /** The player carries a tool of this kind (a dagger counts as a knife, any axe as an axe). */
  tool?: Tool;
  /** The party has room for one more. */
  room?: boolean;
  /** Someone (a person id) is dead, however they died; or is not; or died travelling with the
   *  player. */
  dead?: string;
  alive?: string;
  fell?: string;
  /** A death-fee (party.ts) is owed to this person (true) or not (false). */
  wergild?: boolean;
  /** A death-fee is owed at the inn this person hires out from: they will not sign on. */
  barred?: boolean;
  /** Someone looking for work is staying at the inn this person keeps (true), or nobody. */
  lodgers?: boolean;
  /** This person is owed wages (in the party or the company, or left unpaid). */
  owed?: boolean;
  /** The time of day is within [from, to), hours; it may run past midnight ([21, 5]). */
  hour?: [from: number, to: number];
  /** What this person is doing now, by their day (schedule.ts): a stop's `doing`, or its
   *  spot's name ("forge", "bar", "home"). Any of several. */
  at?: string | string[];
  /** The player has rented the bed this person lets (their `lets`), true, or not, false. */
  lodged?: boolean;
  /** At least one of these holds. */
  any?: Cond[];
}

/** What choosing an answer (or reaching a node) does. */
export interface Effect {
  /** Change in this person's opinion of you (-100 to 100 in all). */
  opinion?: number;
  set?: Flags;
  unset?: Flags;
  /** World flags to set. */
  world?: Flags;
  /** Items given to the player. */
  give?: ItemQty;
  /** Items taken from the player. */
  take?: ItemQty;
  /** Copper paid to the player (negative: paid by the player). */
  coins?: number;
  xp?: number;
  /** HP restored to the player (a meal or a drink taken there and then). */
  heal?: number;
  /** Moves a quest (quests.ts) to a step: starting it, or "done" to finish it. */
  quest?: [id: string, step: string];
  /** This person joins the party (party.ts): true for good, or a quest id to come along
   *  until that quest is done. The person needs a `companion` definition. Signing on costs the
   *  fee in their terms, which the answer shows after its words. */
  join?: true | string;
  /** Teaches the player a skill (a trade) at level 1. */
  teach?: SkillId;
  /** A lesson: raises a skill the player knows to this level (Hero.boost). */
  boost?: [skill: SkillId, level: number];
  /** Writes a spell into the player's book (magic.ts). */
  spell?: SpellId;
  /** Teaches a recipe (recipes.ts): a potion ("potion_embers": its simplest recipe) or a dish
   *  ("hunters_stew"). */
  recipe?: string;
  /** Tells a hint about brewing (potions.ts HINTS, by id), written into the almanac. Say it in
   *  the line in the speaker's own words. */
  lore?: string | string[];
  /** Tells how creatures (by `DEFS` key) take kinds of harm: what their `resist`
   *  (data/creatures.ts) makes them proof against or weak to, written into the almanac under
   *  them. Say it in the line in the speaker's own words, never as a number. */
  foe?: Partial<Record<SheetKey, DamageKind[]>>;
  /** Shows the player these outdoor maps (by id) on their own map of the island. */
  chart?: string[];
  /** Tells what someone (`who`, a person id; the speaker if left out) makes of things as
   *  gifts: item ids or "@groups" (gifts.ts). Kept in the almanac under that person. */
  tastes?: { who?: string } & Partial<Record<Reaction, GiftMatch[]>>;
  /** This person leaves the party, or the player's company (parted on good terms). */
  leave?: true;
  /** This person comes to work for the player's company, at this building (data/company.ts), if
   *  it has a free bunk: straight from the party, if they were in it. They need a `companion`
   *  definition that is `paid`. */
  employ?: string;
  /** Out at work for the player: they are to leave off and go home. */
  recall?: true;
  /** The player rents the bed this person lets (their `lets`): theirs for good, to sleep in
   *  any night. Charge for it with `coins`. */
  lodge?: true;
  /** The player buys a building (data/company.ts) from this person, at its price, which the
   *  answer shows after its words. Its door opens to them from now on. */
  building?: string;
  /** The player pays this person for work on a building of theirs (company/works.ts), which the answer shows the
   *  price of: `larger`, `bed`, or a thing to work at (data/fixtures.ts). */
  improve?: [building: string, what: string];
  /** Opens this person's gear beside the player's bag (fitting.ts), which ends the conversation. They are in
   *  the party or work for the player. */
  fit?: true;
  /** The player pays what this person is owed (as much as the purse holds). */
  pay?: true;
  /** The player promises to pay this member later: they say no more until the next wage falls
   *  due, at a cost in opinion. Sets their flag "promised" until they are paid. */
  wait?: true;
  /** The player pays this person every death-fee owed to them. The answer shows how much. */
  wergild?: true;
}

/** An answer the player can give. */
export interface Option {
  text: string;
  /** Shown only when this holds. */
  if?: Cond;
  /** The node it leads to; none ends the conversation (a buy or sell stays on its node). */
  goto?: string;
  do?: Effect;
  /** Offered only until chosen once. */
  once?: boolean;
  /** The player buys: the price in copper is shaded by opinion, and the answer greys out
   *  when the purse is short or the bag full. */
  buy?: { item: string; price: number; qty?: number };
  /** The player sells every one of an item carried, at `each` copper apiece shaded by
   *  opinion; greyed out when none is carried. */
  sell?: { item: string; each: number };
  /** Opens the person's shop window (their `shop`, shop.ts). The conversation goes on at
   *  `goto` (or stays on this node) when the window is shut. */
  shop?: true;
}

/** A line: always said, or said when its condition holds. A node says its first line that
 *  holds. */
export type Line = string | { if?: Cond; text: string };

export interface TalkNode {
  say: Line | Line[];
  /** Done on reaching the node. */
  do?: Effect;
  /** None: the conversation ends after this (the player gets a "Farewell"). */
  options?: Option[];
}

export interface Conversation {
  /** Where to start: the first entry whose condition holds. */
  start: { if?: Cond; goto: string }[];
  nodes: Record<string, TalkNode>;
}

/** Someone the player can talk to. */
export interface PersonDef {
  name: string;
  /** What they are, shown under the name ("the mayor"). */
  title?: string;
  /** Their opinion of a stranger, -100 to 100 (default 0). */
  opinion?: number;
  talk: Conversation;
  /** Can join the player's party: their looks, kit, wage and temper (party.ts). They are
   *  drawn in their own gear, on the sheet their `looks` name (an "adventurer" kind). */
  companion?: CompanionDef;
  /** A townsperson who would work for the player's company, if asked (people/work.ts). */
  work?: WorkDef;
  /** How they fight when their town turns on the player (uproar.ts, data/uproar.ts): their rank
   *  (default: `child` for a child, else `folk`) and what they fight with (default: by TOWN_MIX,
   *  a sword for a fighter). */
  fights?: { rank?: TownRank; arm?: TownArm };
  /** What they sell and buy, in the shop window an answer with `shop: true` opens. */
  shop?: ShopDef;
  /** What gifts they like and dislike (gifts.ts); none: DEFAULT_TASTE. */
  gifts?: GiftTaste;
  /** Family and neighbours, for the almanac once the player has talked with them: a person
   *  id (people/index.ts) or just a name, and what they are to this person ("daughter"). */
  ties?: { who: string; is: string }[];
  /** How they are drawn: their sheet's kind (defs.ts) and colour variant. Needed with a day. */
  looks?: { kind: string; variant?: string };
  /** Where they are through the day (schedule.ts): they are put in the maps by it, not by
   *  map spawns. */
  day?: Stop[];
  /** Instead of a day: days kept one after another, then over again (schedule.ts), for folk
   *  who travel between towns. A day's last stop runs on into the next day's first. */
  round?: Stop[][];
  /** What they mumble when woken (one is picked); a default otherwise. */
  asleep?: string[];
  /** A bed they let by the night ("<map>/<place id>"): the player may sleep in it only on a
   *  night paid for (the `lodge` effect). */
  lets?: string;
}

// ------------------------------------------------------------------ opinion

export const OPINION_MIN = -100;
export const OPINION_MAX = 100;

/** A word for an opinion, and its colour. */
export function opinionWord(o: number): { word: string; color: string } {
  if (o <= -50) return { word: "Hostile", color: "#e0614f" };
  if (o <= -15) return { word: "Wary", color: "#d8955a" };
  if (o < 15) return { word: "Neutral", color: "#b9ad8e" };
  if (o < 50) return { word: "Friendly", color: "#a9c77a" };
  return { word: "Warm", color: "#ecd27a" };
}

/** Where `opinionWord` changes word, low to high. */
const OPINION_BANDS = [-50, -15, 15, 50];

/** An opinion as its word, its number and a small bar from −100 to 100 with the bands marked
 *  (styles: `.opmeter` in dialogue.css). HTML, numbers only, so nothing to escape. */
export function opinionMeter(o: number): string {
  const v = Math.round(o);
  const { word, color } = opinionWord(v);
  const at = (x: number) => ((x - OPINION_MIN) / (OPINION_MAX - OPINION_MIN)) * 100;
  const ticks = OPINION_BANDS.map((b) => `<i class="tick" style="left:${at(b)}%"></i>`).join("");
  return `<span class="opmeter"><span class="word" style="color:${color}">${word}</span><span class="num">${v}</span>`
    + `<span class="bar">${ticks}<i class="mark" style="left:${at(v)}%;background:${color}"></i></span></span>`;
}

/** What the meter's tooltip says. */
export function opinionTip(o: number): string {
  return `Opinion ${Math.round(o)} (−100 to 100). Wary below −15, Friendly from 15, Warm from 50. `
    + "Gifts, kind answers and help raise it; harm lowers it. Some wares are kept for those they like well enough.";
}

/** A change in opinion as it is shown after a reaction: " (+5)", or nothing. */
export function opinionDelta(d: number): string {
  return d ? ` (${d > 0 ? "+" : "−"}${Math.abs(Math.round(d))})` : "";
}

/** How far prices lean your way, as a share of them: by their opinion of you (TRADE.opinion at its
 *  best, against you for an enemy), and besides that what your level of Trading gives (TRADE,
 *  data/skills.ts). */
export function priceShade(opinion: number, trading: number): number {
  return (TRADE.opinion * opinion) / OPINION_MAX + gain(TRADE.share, trading);
}

/** What someone charges you, by their opinion of you and your level of Trading. */
export function buyPrice(price: number, opinion: number, trading: number): number {
  return Math.max(1, Math.round(price * (1 - priceShade(opinion, trading))));
}

/** What someone pays you. */
export function sellPrice(each: number, opinion: number, trading: number): number {
  return Math.max(1, Math.round(each * (1 + priceShade(opinion, trading))));
}

/** Practice at Trading for selling things of this worth, in copper. */
export function tradeXp(worth: number): number {
  return TRADE.practice * worth;
}

// ------------------------------------------------------------------ memory

export interface Memory {
  opinion: number;
  flags: string[];
  /** Conversations finished or broken off. */
  talks: number;
  /** Once-only answers already chosen, by "node/index". */
  chosen: string[];
  dead?: boolean;
  /** They died travelling with the player. */
  fell?: boolean;
  /** Copper in wages they were owed when they left the party (party.ts), until it is paid. */
  debt?: number;
  /** How they took each thing given them, by item (what the player has learned). */
  gifts?: Record<string, Reaction | "bribe">;
  /** How many of each thing they have been given on `giftDay` (gifts.ts): a new day starts it
   *  afresh, so a favourite is worth its full value again the next day. */
  given?: Record<string, number>;
  /** The day (dayOf) `given` counts. */
  giftDay?: number;
  /** The clock when the player last lowered their opinion (a blow, a bad gift): a grudge
   *  fades only after GRUDGE_HOURS from then. */
  soured?: number;
  /** The clock the fading of a grudge has been counted up to. */
  mended?: number;
  /** Their shop's stock, by item: units the player has sold them more than bought (less if
   *  bought), as of a clock (market.ts, Market.stock). */
  stock?: Record<string, { n: number; at: number }>;
}

/** Hours after an ill turn before a grudge starts to fade, and gifts are taken again. */
export const GRUDGE_HOURS = 24;
/** Opinion a fading grudge gives back a day, up to the person's own starting opinion (or 0
 *  for one who starts out liking the player): it is gifts and kindness that win them over. */
const GRUDGE_MEND = 8;


/** A wild creature's spawn slot (People.wild): dead since a clock, or hurt. */
export interface WildState {
  dead?: number;
  hp?: number;
  /** The clock its HP was noted. */
  at?: number;
}

/** A riding horse away from its spawn (People.horses): the map and spot it was left at (or,
 *  while ridden, where the rider is), the clock it was left, and its home spawn's point; all
 *  in world metres. */
export interface HorseState {
  /** Its sheet ("riding_horse"). */
  kind: string;
  map: string;
  x: number;
  y: number;
  left: number;
  variant: string;
  home: [number, number];
  hp?: number;
}

/** What every person remembers, and what the world knows. Saved by storage.ts. */
export class People {
  all: Record<string, Memory> = {};
  world: string[] = [];
  kills: Record<string, number> = {};
  /** Quests given, by id (quests.ts). */
  /** Where each quest stands. A new game begins with none; a saved game replaces this with
   *  its own. */
  quests: Record<string, QuestState> = {};
  /** The buildings the player owns, and what is in them (company/company.ts). */
  company = new Company();
  /** Who is in the player's party, in order (party.ts). */
  party: MemberState[] = [];
  /** Death-fees owed for members who died (party.ts). */
  wergilds: Wergild[] = [];
  /** Where members who died lie with their gear still on them, by person id: the map, and the
   *  point in its own metres (game.ts, tendBodies). */
  bodies: Record<string, { map: string; at: [number, number]; coins?: number }> = {};
  /** Wages are paid by themselves as each day ends, when the purse runs to it (party.ts). */
  autoPay = true;
  /** Companions' gear and bags, by person id, kept after they leave the party. */
  kits: Record<string, Hero> = {};
  /** People made up as they were needed (strangers.ts), by id: those about now, and those the
   *  player has had to do with. */
  strangers: Record<string, Stranger> = {};
  /** Empty places at the inns, by "<inn>/<place>": the clock when the next visitor comes
   *  (visitors.ts). */
  vacant: Record<string, number> = {};
  /** What the player has found out, for the almanac (journal.ts). */
  journal = new Journal();
  /** The time: game hours since midnight before day 1 (daytime.ts). */
  clock = START_HOUR;
  /** Plants gathered (forage.ts), by map and the plant's prop index: the clock when it has
   *  grown back (a small plant) or bears again (a picked-over shrub or tree). */
  foraged: Record<string, Record<number, number>> = {};
  /** What the rocks are drawn from (rocks.ts): each game's own. */
  rockSeed = Math.floor(Math.random() * 2 ** 31);
  /** Rocks mined, by map and prop index: the strikes left, and the night of the slide that left the
   *  rock. One from before its patch's last slide counts for nothing. */
  mined: Record<string, Record<number, [left: number, night: number]>> = {};
  /** The player's furnaces with something in them (smelt.ts), by the fixture's id (Chests.fixtures). */
  furnaces: Record<string, Furnace> = {};
  /** Water fished lately, by anyone: what is left in it (fished.ts). */
  fished = new Fished();
  /** Beds let to the player ("<map>/<place id>"): once paid for, theirs for good. */
  lodgings: string[] = [];
  /** Where the player stood by the bed they last slept in (the map's own metres): they wake
   *  there after a death. None yet: where the game begins. */
  bed?: { map: string; at: [number, number] };
  /** Wild creatures (a map's spawns) that are dead or hurt, by map and spawn slot
   *  ("<group>.<index>"): the clock it died (it comes back a day later), or its HP and the
   *  clock that was noted (it mends while the player is away). A whole, living one has none. */
  wild: Record<string, Record<string, WildState>> = {};
  /** The lines that have shown over the player, oldest first (messages.ts). */
  messages: Message[] = [];
  /** The sewers under Aldermouth: how deep the player has been, and the floor they are on (sewerrun.ts). */
  sewer: SewerState = freshSewer();
  /** Riding horses left away from home, by their home spawn ("<map>/<group>.<index>"). One
   *  with no entry is at home; an entry a day old is forgotten (it has gone home). */
  horses: Record<string, HorseState> = {};

  /** Whether the player has rented this bed. */
  lodged(bed: string): boolean {
    return this.lodgings.includes(bed);
  }

  static load(): People {
    try {
      return People.from(autosaved(AUTOSAVE.people));
    } catch {
      return new People();
    }
  }

  static from(saved: ReturnType<People["toJSON"]> | null | undefined): People {
    const p = new People();
    if (saved?.version !== SAVE_VERSION) return p;
    p.all = saved.all;
    p.world = saved.world;
    p.kills = saved.kills;
    // Quests since retired (the troll, the wyvern, the dragon of old) are dropped.
    p.quests = Object.fromEntries(Object.entries(saved.quests ?? {}).filter(([id]) => QUESTS[id]));
    p.company = Company.from(saved.company, saved.world, saved.clock ?? 0);
    p.party = saved.party ?? [];
    p.autoPay = saved.autoPay ?? true;
    p.wergilds = saved.wergilds ?? [];
    p.bodies = saved.bodies ?? {};
    for (const [id, k] of Object.entries(saved.kits ?? {})) {
      const kit = Hero.from(k);
      if (kit) p.kits[id] = kit;
    }
    p.strangers = saved.strangers ?? {};
    p.vacant = saved.vacant ?? {};
    p.journal = Journal.from(saved.journal);
    if (typeof saved.clock === "number" && Number.isFinite(saved.clock)) p.clock = saved.clock;
    p.foraged = saved.foraged ?? {};
    p.rockSeed = saved.rockSeed ?? p.rockSeed;
    p.mined = saved.mined ?? {};
    p.furnaces = saved.furnaces ?? {};
    p.fished = Fished.from(saved.fished);
    // Older saves kept one bed for a night: a bed rented then is kept.
    p.lodgings = saved.lodgings ?? (saved.lodging ? [saved.lodging.bed] : []);
    p.bed = saved.bed;
    p.wild = saved.wild ?? {};
    p.horses = saved.horses ?? {};
    p.messages = saved.messages ?? [];
    if (saved.sewer) p.sewer = { deepest: saved.sewer.deepest, beaten: saved.sewer.beaten, seen: FloorSeen.from(saved.sewer.seen) };
    return p;
  }

  /** Whether the player has had to do with someone made up: talked with them, hired them (to
   *  travel, or to work), or struck them. These are kept; others only while they stay at an inn. */
  acquainted(id: string): boolean {
    const m = this.all[id];
    return this.party.some((x) => x.id === id) || !!this.company.employees[id] || (!!m && (m.talks > 0 || m.flags.length > 0 || m.soured !== undefined || !!m.dead));
  }

  /** Forgets the people made up who are gone (not `about`, with no place at an inn) and whom the
   *  player has had nothing to do with. Those the player knew are remembered, but not their
   *  gear. */
  forget(about: (id: string) => boolean): void {
    for (const [id, s] of Object.entries(this.strangers)) {
      if (about(id) || s.stay || this.bodies[id] || this.party.some((m) => m.id === id) || this.company.employees[id]) continue;
      if (!this.acquainted(id)) {
        delete this.strangers[id];
        delete this.all[id];
        this.journal.forgetPerson(id);
      }
      delete this.kits[id];
    }
  }

  toJSON() {
    const kits: Record<string, HeroData> = {};
    const passing = (id: string) => !!this.strangers[id] && !this.strangers[id].stay && !this.acquainted(id);
    // A visitor the player doesn't know has their kit made again from what is kept of them.
    for (const [id, k] of Object.entries(this.kits)) if (!this.strangers[id] || this.acquainted(id)) kits[id] = k.toJSON();
    return {
      version: SAVE_VERSION, all: this.all, world: this.world, kills: this.kills,
      quests: this.quests as Record<string, QuestState> | undefined,
      company: this.company.toJSON() as CompanyData | undefined,
      party: this.party as MemberState[] | undefined,
      autoPay: this.autoPay as boolean | undefined,
      wergilds: this.wergilds as Wergild[] | undefined,
      bodies: this.bodies as People["bodies"] | undefined,
      kits: kits as Record<string, HeroData> | undefined,
      strangers: Object.fromEntries(Object.entries(this.strangers).filter(([id]) => !passing(id))) as Record<string, Stranger> | undefined,
      vacant: this.vacant as Record<string, number> | undefined,
      journal: this.journal.toJSON(passing) as JournalData | undefined,
      clock: this.clock as number | undefined,
      foraged: this.foraged as Record<string, Record<number, number>> | undefined,
      rockSeed: this.rockSeed as number | undefined,
      mined: this.mined as People["mined"] | undefined,
      furnaces: this.furnaces as People["furnaces"] | undefined,
      fished: this.fished.toJSON() as FishedData | undefined,
      lodgings: this.lodgings as string[] | undefined,
      bed: this.bed as People["bed"],
      // Older saves only (one bed, for a night): read by from(), never written.
      lodging: undefined as { bed: string; until: number } | null | undefined,
      wild: this.wild as Record<string, Record<string, WildState>> | undefined,
      horses: this.horses as Record<string, HorseState> | undefined,
      messages: this.messages as Message[] | undefined,
      sewer: { ...this.sewer, seen: this.sewer.seen?.toJSON() } as { deepest: number; beaten: number[]; seen?: ReturnType<FloorSeen["toJSON"]> } | undefined,
    };
  }

  save(): void {
    void writeRecords({ [AUTOSAVE.people]: this });
  }

  /** A person's memory, made the first time it is needed. */
  memory(id: string, def: PersonDef): Memory {
    let m = this.all[id];
    if (!m) m = this.all[id] = { opinion: def.opinion ?? 0, flags: [], talks: 0, chosen: [] };
    this.settle(m, def);
    return m;
  }

  /** Lets time soften a grudge: from a day after the last ill turn, a dislike fades by
   *  GRUDGE_MEND a day toward their own starting opinion (never past 0). */
  private settle(m: Memory, def: PersonDef): void {
    const floor = Math.min(0, def.opinion ?? 0);
    if (m.soured === undefined || m.dead || m.opinion >= floor) return;
    const from = Math.max(m.mended ?? 0, m.soured + GRUDGE_HOURS);
    const gain = Math.floor(((this.clock - from) / 24) * GRUDGE_MEND);
    if (gain <= 0) return;
    m.opinion = Math.min(floor, m.opinion + gain);
    m.mended = from + (gain / GRUDGE_MEND) * 24;
  }

  /** Still smarting from an ill turn less than GRUDGE_HOURS ago, and not over it. */
  raw(m: Memory): boolean {
    return m.opinion < 0 && m.soured !== undefined && this.clock - m.soured < GRUDGE_HOURS;
  }

  /** Abandons a quest under way (or a standing offer): it leaves the quest log and the map. */
  dropQuest(id: string): void {
    const q = this.quests[id];
    if (q && !over(q)) q.dropped = true;
  }

  /** Closes a quest that cannot be finished, `lost` having died. */
  failQuest(id: string, lost: string): Note {
    this.quests[id] = { step: "failed", lost };
    return { text: `Quest failed: ${QUESTS[id].title}`, color: "#e0846f", big: true };
  }

  /** Takes an abandoned quest up again, where it was left. */
  resumeQuest(id: string): Note | null {
    const q = this.quests[id];
    if (!q?.dropped) return null;
    delete q.dropped;
    if (q.from !== undefined && !this.ready(id)) q.from = this.clock;
    return { text: `Quest taken up again: ${QUESTS[id]?.title ?? id}`, color: "#ecd27a" };
  }

  /** Moves a quest to a step; returns a line for the player, or null if nothing changed. */
  setQuest(id: string, step: string): Note | null {
    const def = QUESTS[id];
    const was = this.quests[id];
    if (!def || was?.step === step || (was && over(was))) return null;
    const kill = def.steps[step]?.kill;
    const hunts = kill || def.steps[step]?.lair;
    this.quests[id] = { step, ...(kill ? { since: this.killsOf(kill[0]) } : {}), ...(hunts ? { from: this.clock } : {}) };
    if (step === "done") return { text: `Quest done: ${def.title}`, color: "#ecd27a", big: true };
    if (!was) return { text: `${def.standing ? "New offer" : "New quest"}: ${def.title}`, color: "#ecd27a" };
    return { text: `Quest: ${def.title}`, color: "#ecd27a" };
  }

  /** Kills toward a quest's current step, or the things it asks to be brought that the
   *  player carries, and how many it wants (null when the step asks for neither). */
  progress(id: string, hero?: Hero): { got: number; need: number } | null {
    const q = this.quests[id];
    const step = q && QUESTS[id]?.steps[q.step];
    if (step?.bring) return { got: Math.min(step.bring[1], hero ? count(hero, step.bring[0]) : 0), need: step.bring[1] };
    const kill = step?.kill;
    if (!kill) return null;
    return { got: Math.min(kill[1], this.killsOf(kill[0]) - (q.since ?? 0)), need: kill[1] };
  }

  /** Kills of a kind for a quest: its own and its kin's (a cave spider or the brood mother
   *  counts as a spider, the wolf chief as a wolf; defs.ts, `kin`). */
  killsOf(kind: string): number {
    let n = this.kills[kind] ?? 0;
    for (const [k, def] of Object.entries(DEFS)) if (def.kin === kind) n += this.kills[k] ?? 0;
    return n;
  }

  /** Whether something is settled, that spawns come `after` or `until` (mapdata.ts): a quest is finished
   *  ("open_pass") or past one of its steps ("open_pass.troll"), or a world flag is set. */
  settled(what: string): boolean {
    if (this.world.includes(what)) return true;
    const [id, step] = what.split(".");
    const q = this.quests[id];
    if (!q || !QUESTS[id]) return false;
    if (!step || q.step === "done") return q.step === "done";
    const steps = Object.keys(QUESTS[id].steps);
    return steps.indexOf(q.step) > steps.indexOf(step);
  }

  /** Whether one that died at `dead` was killed for a quest that has all its kills and waits only for its
   *  giver to be told: it is not back before then, so what the player comes to report is true. */
  killedFor(kind: string, map: string, dead: number): boolean {
    return Object.entries(this.quests).some(([id, q]) => {
      const step = QUESTS[id]?.steps[q.step];
      if (!step?.kill || q.dropped || q.from === undefined || dead <= q.from || !this.ready(id)) return false;
      if (step.lairsIn && !step.lairsIn.includes(map)) return false;
      return kind === step.kill[0] || DEFS[kind as keyof typeof DEFS]?.kin === step.kill[0];
    });
  }

  /** Whether a creature of a map's, dead since `dead` (the clock), is wanted back before its
   *  time: a quest under way is after its kind there (or its kin), and it died before the
   *  quest's step began. One killed for the quest stays dead its usual time. */
  wantedBack(kind: string, map: string, dead: number): boolean {
    return Object.entries(this.quests).some(([id, q]) => {
      if (q.dropped || q.from === undefined || dead > q.from) return false;
      const step = QUESTS[id]?.steps[q.step];
      const want = step?.kill?.[0] ?? step?.lair;
      if (!want || (step!.lairsIn && !step!.lairsIn.includes(map))) return false;
      return kind === want || DEFS[kind as keyof typeof DEFS]?.kin === want;
    });
  }

  /** Counts a kill; returns lines for quests it completed the kills of. */
  killed(kind: string): Note[] {
    const before = Object.keys(this.quests).filter((id) => this.ready(id));
    this.kills[kind] = (this.kills[kind] ?? 0) + 1;
    return Object.keys(this.quests)
      .filter((id) => !before.includes(id) && this.ready(id))
      .map((id) => ({ text: `${QUESTS[id].title}: return to ${QUESTS[id].giver.split(",")[0]}`, color: "#ecd27a" }));
  }

  /** A quest's current step has the kills (or, given the hero, the things) it asks for. */
  ready(id: string, hero?: Hero): boolean {
    const p = this.progress(id, hero);
    return !!p && p.got >= p.need;
  }

  /** Changes an opinion of the player (kept within its bounds). */
  sway(m: Memory, by: number): void {
    m.opinion = Math.max(OPINION_MIN, Math.min(OPINION_MAX, m.opinion + by));
    if (by < 0) {
      m.soured = this.clock;
      m.mended = this.clock;
    }
  }
}

// ------------------------------------------------------------------ running a conversation

/** What a conversation needs from the game. */
export interface TalkHost {
  hero: Hero;
  people: People;
  /** The player has a weapon drawn. */
  armed: boolean;
  note(n: Note): void;
  gainXp(n: number): void;
  heal(n: number): void;
  /** The player's party (party.ts). */
  party: TalkParty;
  /** Those who work for the player's company (company/staff.ts). */
  staff: TalkStaff;
  /** What someone is doing now, by their day (schedule.ts), or null for those without one. */
  doing(id: string): string | null;
  /** A quest can no longer be finished, someone it needs being dead (questmarks.ts). */
  lost(quest: string): boolean;
  /** Shows the player some outdoor maps on their map of the island; false if they knew all of them. */
  unveil(maps: string[]): boolean;
  /** Whether the player's map shows all of these already. */
  unveiled(maps: string[]): boolean;
  /** Those this person knows well enough to say what they like (people/index.ts, kith), and whose liking is
   *  worth having (friendship.ts). */
  kith(id: string): { id: string; def: PersonDef }[];
}

/** What a conversation can ask of the party. */
export interface TalkParty {
  has(id: string): boolean;
  /** Room for one more. */
  room(): boolean;
  /** Copper owed to a member, or to someone who left unpaid. */
  owed(id: string): number;
  /** The death-fees owed to someone: how much in all, and for whom. */
  wergildTo(id: string): { amount: number; names: string };
  payWergild(id: string): void;
  /** What someone for hire can do, in a line. */
  skillText(id: string): string;
  /** Who is staying at someone's inn and looking for work, in words; "" for nobody. */
  lodgers(keeper: string): string;
  /** A death-fee is owed at the inn someone hires out from. */
  barred(id: string): boolean;
  /** What it takes to hire someone, and what they have of their own, in words. */
  terms(id: string): Terms;
  gearText(id: string): string;
  join(id: string, quest?: string): void;
  leave(id: string): void;
  pay(id: string): void;
  /** A promise to pay a member later. */
  wait(id: string): void;
}

/** What a conversation can ask of the player's company. */
export interface TalkStaff {
  has(id: string): boolean;
  /** A free bunk in a building of the player's, or in any of them. */
  room(building?: string): boolean;
  /** What someone is paid there, or would ask, and their death-fee. */
  terms(id: string): { wage: number; wergild: number };
  owed(id: string): number;
  hire(id: string, building: string): void;
  dismiss(id: string): void;
  pay(id: string): void;
  /** Out at work: what they are doing ("We're ...", or "I'm ..."), and what they have with them, in words ("We've" or "I've" before it). */
  abroad(id: string): { have: string; errand: string; pack: string } | null;
  /** The player tells them, and whoever is with them, to leave off and go home. */
  recall(id: string): void;
}

export interface ShownOption {
  text: string;
  /** Greyed out (shown, but cannot be chosen), with why. */
  off?: string;
  /** Index into the node's options; -1 for the leave-taking offered to someone who won't talk,
   *  -2 for asking what `about` would like. */
  index: number;
  /** Asking what someone they know would like as a gift (Talk.askable). */
  about?: string;
}

const list = (f: Flags | undefined): string[] => (f === undefined ? [] : typeof f === "string" ? [f] : f);
const itemQty = (q: ItemQty): [string, number] => (typeof q === "string" ? [q, 1] : q);

function count(hero: Hero, id: string): number {
  return hero.bag.reduce((n, s) => n + (s?.id === id ? s.qty : 0), 0);
}

/** How many the player has, in the bag or worn (a rod held to fish still counts as had). */
function owns(hero: Hero, id: string): number {
  return count(hero, id) + Object.values(hero.worn).filter((w) => w === id).length;
}

/** Takes up to qty of an item out of the bag; returns how many were taken. */
function takeItem(hero: Hero, id: string, qty: number): number {
  let left = qty;
  for (let i = 0; i < hero.bag.length && left > 0; i++) {
    const s = hero.bag[i];
    if (s?.id !== id) continue;
    const n = Math.min(left, s.qty);
    s.qty -= n;
    left -= n;
    if (s.qty <= 0) hero.bag[i] = null;
  }
  return qty - left;
}

/** One conversation with one person, from its start until it ends. */
export class Talk {
  readonly memory: Memory;
  node = "";
  /** What they are saying now. */
  text = "";
  options: ShownOption[] = [];
  /** The conversation is over: shown with a single farewell. */
  ended = false;
  /** A word on how the last answer went down ("Hedda liked that."), until the next answer. */
  reaction: { text: string; color: string } | null = null;
  /** Bumped whenever what is shown changes. */
  version = 0;
  /** An answer opened the shop window; the game shows it, and calls `resume` when it shuts. */
  shopping = false;
  /** An answer asked to see to their gear; the game opens it as the conversation ends. */
  fitting = false;
  /** They have been asked what someone they know would like: once a conversation. */
  asked = false;

  constructor(
    readonly id: string,
    readonly def: PersonDef,
    readonly host: TalkHost,
    /** A node to begin at, instead of the first `start` entry that holds: they started it
     *  (a member come to talk about money). */
    from?: string,
  ) {
    this.memory = host.people.memory(id, def);
    const entry = def.talk.start.find((e) => this.holds(e.if));
    this.enter(from && def.talk.nodes[from] ? from : entry?.goto ?? Object.keys(def.talk.nodes)[0]);
  }

  get name(): string {
    return this.def.name;
  }

  /** The player's answer: the index of a shown option, or anything once it has ended.
   *  True when the answer itself took leave (no `goto`), so the box can close at once
   *  rather than show a second farewell. */
  choose(shownIndex: number): boolean {
    if (this.ended) return false;
    const shown = this.options[shownIndex];
    if (!shown || shown.off) return false;
    if (shown.about) {
      this.tell(shown.about);
      return false;
    }
    if (shown.index < 0) {  // the leave-taking offered to someone who won't talk
      this.end();
      return true;
    }
    const opt = this.def.talk.nodes[this.node].options![shown.index];
    const before = this.memory.opinion;
    if (opt.once) this.memory.chosen.push(`${this.node}/${shown.index}`);
    if (opt.buy) this.buy(opt.buy);
    if (opt.sell) this.sell(opt.sell);
    if (opt.do) this.apply(opt.do);
    if (opt.shop && this.def.shop) this.shopping = true;
    const stay = (opt.buy || opt.sell || opt.shop) && !opt.goto;
    if (stay) this.enter(this.node, false);
    else if (opt.goto) this.enter(opt.goto);
    else this.end();
    this.react(before);
    return !stay && !opt.goto;
  }

  /** Back from the shop window: the node's lines and answers again, as they now stand
   *  (opinion and the purse may have changed). */
  resume(): void {
    this.shopping = false;
    if (!this.ended) this.enter(this.node, false);
  }

  /** They say something outside the graph (to a gift): the node's answers stay. */
  say(text: string, reaction: { text: string; color: string } | null): void {
    this.text = text;
    this.reaction = reaction;
    if (!this.ended) this.enter(this.node, false);
    this.text = text;
    this.version++;
  }

  /** Ends the conversation (also when the player walks off): it counts as a talk had. */
  end(): void {
    if (!this.ended) this.memory.talks++;
    this.ended = true;
    this.options = [];
    this.version++;
    this.host.people.save();
  }

  // ---------------------------------------------------------------- internals

  /** Someone they know (kin, a friend, a neighbour: their ties, or whose ties name them) whom
   *  the player has met or seen, and whose taste in gifts nobody has yet let slip: they can be
   *  asked what that one would like, once a conversation, unless they dislike the player. */
  private askable(): { id: string; def: PersonDef } | null {
    if (this.asked || this.memory.opinion < 0) return null;
    const p = this.host.people;
    return this.host.kith(this.id).find(({ id, def }) =>
      !!def.gifts?.hint && !p.all[id]?.dead && !!p.journal.people[id] && !p.journal.tastes[id]?.hint) ?? null;
  }

  /** What they say `about` would like: that one's own hint, kept in the almanac as theirs. */
  private tell(about: string): void {
    const k = this.host.kith(this.id).find((x) => x.id === about)!;
    const name = k.def.name;
    const hint = upperFirst(k.def.gifts!.hint!);
    const leads = [`${name}? ${hint}`, `For ${name}? ${hint}`, `${name}, now. ${hint}`];
    const said = leads[[...this.id + about].reduce((n, ch) => n + ch.charCodeAt(0), 0) % leads.length];
    this.asked = true;
    this.host.people.journal.heardHint(about, this.id);
    this.host.note({ text: `Noted in the almanac: what ${name} likes`, color: "#a9c77a" });
    this.reaction = null;
    this.enter(this.node, false);
    this.text = said;
    this.version++;
  }

  private enter(id: string, run = true): void {
    const node = this.def.talk.nodes[id];
    if (!node) {
      console.warn(`${this.id}: no node ${id}`);
      this.end();
      return;
    }
    this.node = id;
    if (run && node.do) this.apply(node.do);
    const lines = Array.isArray(node.say) ? node.say : [node.say];
    const line = lines.find((l) => typeof l === "string" || this.holds(l.if));
    this.text = this.fill(line === undefined ? "…" : typeof line === "string" ? line : line.text);
    this.options = [];
    (node.options ?? []).forEach((o, index) => {
      if (o.once && this.memory.chosen.includes(`${id}/${index}`)) return;
      if (!this.holds(o.if)) return;
      // Nobody is set a task that cannot be finished any more.
      if (o.do?.quest && !this.host.people.quests[o.do.quest[0]] && this.host.lost(o.do.quest[0])) return;
      this.options.push(this.show(o, index));
    });
    if (!node.options?.length) {
      // Someone who has turned against the player still hears them out long enough to be
      // offered a gift (the way back into their good books); anyone else's last word ends it.
      if (this.memory.opinion < 0 && !this.memory.dead) {
        this.options = [{ text: "Farewell.", index: -1 }];
        this.version++;
        return;
      }
      this.end();
      return;
    }
    // Every answer hidden (an author's slip): let the player leave rather than be stuck.
    if (!this.options.length) this.end();
    else if (id === "hub") {
      // Asking after someone they know, just above the leave-taking (an answer that only
      // leaves: no goto and nothing done).
      const k = this.askable();
      if (k) {
        const opts = node.options!;
        const last = this.options.length - 1;
        const o = opts[this.options[last].index];
        const leaves = o && !o.goto && !o.do && !o.buy && !o.sell && !o.shop;
        this.options.splice(leaves ? last : last + 1, 0, { text: `What would ${k.def.name} like, as a gift?`, index: -2, about: k.id });
      }
    }
    this.version++;
  }

  /** The effects of the answers shown. */
  private get effects(): Effect[] {
    return this.options.map((o) => this.def.talk.nodes[this.node]?.options?.[o.index]?.do ?? {});
  }

  /** While an answer would sign this person on: they are for hire here and now, and the box
   *  shows what they can do and what they ask (dialogue.ts). */
  get offers(): boolean {
    return !!workerDef(this.def) && (this.effects.some((e) => e.employ) || (!this.host.party.has(this.id) && this.effects.some((e) => e.join)));
  }

  /** Them as the box shows them while they are for hire: `work`, what they ask to work for the
   *  player's company, when that is what is offered. */
  get offer(): { level: number; skills: string; gear: string; terms: Terms; paid: boolean; work?: { wage: number; wergild: number } } {
    const { party, staff } = this.host;
    const comp = workerDef(this.def)!;
    return {
      level: comp.level, skills: party.skillText(this.id), gear: party.gearText(this.id), terms: party.terms(this.id), paid: !!comp.paid,
      work: this.effects.some((e) => e.employ) ? staff.terms(this.id) : undefined,
    };
  }

  /** Copper this person is owed in wages. */
  private get owed(): number {
    const { party, staff } = this.host;
    return (staff.has(this.id) ? staff : party).owed(this.id);
  }

  /** The player's level of Trading: always their own, as it is they who do the talking. */
  get trading(): number {
    return this.host.hero.skill("trading");
  }

  private show(o: Option, index: number): ShownOption {
    const h = this.host.hero;
    let text = this.fill(o.text);
    let off: string | undefined;
    // An answer that costs money says what, after its words: "An ale (1c)".
    const priced = (copper: number) => (text = `${text.replace(/[.,]$/, "")} (${coinText(copper)})`);
    if (o.buy) {
      const price = buyPrice(o.buy.price, this.memory.opinion, this.trading) * (o.buy.qty ?? 1) + Math.max(0, -(o.do?.coins ?? 0));
      priced(price);
      if (h.coins < price) off = "Not enough money";
      else if (!h.room(o.buy.item)) off = "No room in your bag";
    } else if (o.do?.join && this.host.party.terms(this.id).fee) {
      const { fee } = this.host.party.terms(this.id);
      priced(fee);
      if (this.def.companion?.paid && this.host.party.barred(this.id)) off = "Not while a wergild is owed here";
      else if (h.coins < fee) off = "Not enough money";
    } else if (o.do?.employ) {
      if (!this.host.party.has(this.id) && this.host.party.barred(this.id)) off = "Not while a wergild is owed here";
    } else if (o.do?.building) {
      const { price } = BUILDINGS[o.do.building];
      priced(price);
      if (h.coins < price) off = "Not enough money";
    } else if (o.do?.improve) {
      const { price } = workTerms(...o.do.improve);
      priced(price);
      off = workBar(this.host.people.company, ...o.do.improve) ?? (h.coins < price ? "Not enough money" : undefined);
    } else if (o.do?.wergild) {
      const { amount } = this.host.party.wergildTo(this.id);
      priced(amount);
      if (h.coins < amount) off = "Not enough money";
    } else if (o.do?.coins !== undefined && o.do.coins < 0) priced(-o.do.coins);
    if (o.sell) {
      const n = count(h, o.sell.item);
      const each = sellPrice(o.sell.each, this.memory.opinion, this.trading);
      text += n ? ` (${n} × ${coinText(each)})` : "";
      if (!n) off = `You have no ${ITEMS[o.sell.item]?.name ?? o.sell.item}`;
    }
    return { text, off, index };
  }

  /** Whether a condition holds for this person and the player now. */
  holds(c: Cond | undefined): boolean {
    if (!c) return true;
    const m = this.memory;
    const p = this.host.people;
    const h = this.host.hero;
    if (c.met !== undefined && (m.talks > 0) !== c.met) return false;
    if (c.opinion !== undefined && m.opinion < c.opinion) return false;
    if (c.below !== undefined && m.opinion >= c.below) return false;
    if (!list(c.flag).every((f) => m.flags.includes(f))) return false;
    if (list(c.not).some((f) => m.flags.includes(f))) return false;
    if (!list(c.world).every((f) => p.world.includes(f))) return false;
    if (list(c.notWorld).some((f) => p.world.includes(f))) return false;
    const { staff } = this.host;
    if (c.employer !== undefined && staff.room() !== c.employer) return false;
    if (c.bunk !== undefined && !staff.room(c.bunk)) return false;
    if (c.employed !== undefined && staff.has(this.id) !== c.employed) return false;
    if (c.abroad !== undefined && !!staff.abroad(this.id) !== c.abroad) return false;
    if (c.sewer !== undefined && p.sewer.deepest < c.sewer) return false;
    if (c.hired !== undefined && !staff.has(c.hired)) return false;
    if (c.applicant !== undefined && waits(p, this.id) !== c.applicant) return false;
    if (c.owns && p.company.owns(c.owns[0]) !== c.owns[1]) return false;
    if (c.owner !== undefined && Object.keys(p.company.buildings).length > 0 !== c.owner) return false;
    if (c.larger && !!p.company.buildings[c.larger[0]]?.larger !== c.larger[1]) return false;
    if (c.has !== undefined) {
      const [id, qty] = itemQty(c.has);
      if (owns(h, id) < qty) return false;
    }
    if (c.lacks !== undefined && owns(h, c.lacks) > 0) return false;
    if (c.coins !== undefined && h.coins < c.coins) return false;
    if (c.level !== undefined && h.level < c.level) return false;
    if (c.armed !== undefined && this.host.armed !== c.armed) return false;
    if (c.talks !== undefined && m.talks < c.talks) return false;
    if (c.knows && h.knows(c.knows[0]) !== c.knows[1]) return false;
    if (c.recipe && knowsRecipe(p, c.recipe[0]) !== c.recipe[1]) return false;
    if (c.skill && h.skills[c.skill[0]].level < c.skill[1]) return false;
    if (c.skillUnder && h.skills[c.skillUnder[0]].level >= c.skillUnder[1]) return false;
    if (c.tool !== undefined && !h.hasTool(c.tool)) return false;
    if (c.killed && (p.kills[c.killed[0]] ?? 0) < c.killed[1]) return false;
    if (c.quest && (p.quests[c.quest[0]]?.step ?? "") !== c.quest[1]) return false;
    if (c.noQuest !== undefined && p.quests[c.noQuest]) return false;
    if (c.questReady !== undefined && !p.ready(c.questReady, h)) return false;
    const party = this.host.party;
    if (c.party !== undefined && party.has(this.id) !== c.party) return false;
    if (c.room !== undefined && party.room() !== c.room) return false;
    if (c.dead !== undefined && !p.all[c.dead]?.dead) return false;
    if (c.alive !== undefined && p.all[c.alive]?.dead) return false;
    if (c.fell !== undefined && !p.all[c.fell]?.fell) return false;
    if (c.wergild !== undefined && party.wergildTo(this.id).amount > 0 !== c.wergild) return false;
    if (c.lodgers !== undefined && !!party.lodgers(this.id) !== c.lodgers) return false;
    if (c.barred !== undefined && party.barred(this.id) !== c.barred) return false;
    if (c.owed !== undefined && this.owed > 0 !== c.owed) return false;
    if (c.hour && !inHours(hourOf(p.clock), c.hour)) return false;
    if (c.at !== undefined) {
      const now = this.host.doing(this.id);
      if (!now || !list(c.at).includes(now)) return false;
    }
    if (c.lodged !== undefined && (!!this.def.lets && p.lodged(this.def.lets)) !== c.lodged) return false;
    if (c.any && !c.any.some((a) => this.holds(a))) return false;
    return true;
  }

  private apply(e: Effect): void {
    const m = this.memory;
    const p = this.host.people;
    const h = this.host.hero;
    if (e.opinion) p.sway(m, e.opinion);
    for (const f of list(e.set)) if (!m.flags.includes(f)) m.flags.push(f);
    for (const f of list(e.unset)) m.flags = m.flags.filter((x) => x !== f);
    for (const f of list(e.world)) if (!p.world.includes(f)) p.world.push(f);
    if (e.take !== undefined) {
      const [id, qty] = itemQty(e.take);
      const n = takeItem(h, id, qty);
      if (n) this.host.note({ text: `−${counted(id, n)}`, color: "#c9b994" });
    }
    if (e.give !== undefined) this.give(...itemQty(e.give));
    if (e.coins) this.pay(e.coins);
    if (e.xp) this.host.gainXp(e.xp);
    if (e.teach) {
      const note = h.learn(e.teach);
      if (note) this.host.note(note);
    }
    if (e.boost) {
      const note = h.boost(...e.boost);
      if (note) this.host.note(note);
    }
    if (e.spell) {
      const note = h.learnSpell(e.spell);
      if (note) this.host.note(note);
    }
    if (e.heal) this.host.heal(e.heal);
    if (e.lodge && this.def.lets && !p.lodged(this.def.lets)) {
      p.lodgings.push(this.def.lets);
      this.host.note({ text: "A bed of your own, any night", color: "#ecd27a" });
    }
    if (e.recipe) {
      const r = teachRecipe(e.recipe);
      if (r && p.journal.taught(r, this.id)) this.host.note({ text: `Recipe: ${ITEMS[r.result].name}`, color: "#ecd27a", big: true });
    }
    if (e.chart && this.host.unveil(e.chart)) this.host.note({ text: "Drawn on your map (M)", color: "#9fe0ff" });
    if (e.tastes) {
      const who = e.tastes.who ?? this.id;
      const news = (["love", "like", "neutral", "dislike", "refuse"] as Reaction[])
        .map((r) => p.journal.heardTaste(who, r, e.tastes![r] ?? [], this.id)).some(Boolean);
      if (news) this.host.note({ text: `Noted in the almanac: what ${p.journal.people[who]?.name ?? "they"} like${p.journal.people[who] ? "s" : ""}`, color: "#a9c77a" });
    }
    if (loreList(e.lore).filter((h) => p.journal.heardBrewHint(h, this.id)).length) this.host.note({ text: "Noted in the almanac: a brewer's hint", color: "#b98aff" });
    for (const [kind, kinds] of Object.entries(e.foe ?? {}) as [SheetKey, DamageKind[]][]) {
      if (kinds.filter((by) => p.journal.heardFoe(kind, by, this.id)).length) this.host.note({ text: `Noted in the almanac: how the ${DEFS[kind].name.toLowerCase()} takes blows`, color: "#e8a87a" });
    }
    if (e.quest) {
      const note = p.setQuest(...e.quest);
      if (note) this.host.note(note);
    }
    if (e.building && !p.company.owns(e.building)) {
      const def = BUILDINGS[e.building];
      this.pay(-def.price);
      p.company.buy(e.building, p.clock);
      if (!p.world.includes(def.flag)) p.world.push(def.flag);
      this.host.note({ text: `${upperFirst(def.name)} is yours`, color: "#ecd27a", big: true });
    }
    if (e.improve && !workBar(p.company, ...e.improve)) {
      const [building, what] = e.improve;
      const { price, days } = workTerms(building, what);
      this.pay(-price);
      beginWork(p.company, building, what, p.clock);
      this.host.note({ text: `Work on ${BUILDINGS[building].name}: done in ${days === 1 ? "a day" : `${days} days`}, while you are out of it`, color: "#ecd27a" });
    }
    const { party, staff } = this.host;
    if (e.pay) (staff.has(this.id) ? staff : party).pay(this.id);
    if (e.wergild) this.host.party.payWergild(this.id);
    if (e.wait) this.host.party.wait(this.id);
    if (e.join) this.host.party.join(this.id, typeof e.join === "string" ? e.join : undefined);
    if (e.employ) staff.hire(this.id, e.employ);
    if (e.recall) staff.recall(this.id);
    if (e.fit) this.fitting = true;
    if (e.leave) {
      if (staff.has(this.id)) staff.dismiss(this.id);
      else party.leave(this.id);
    }
    p.save();
  }

  private give(id: string, qty: number): void {
    const n = this.host.hero.add(id, qty);
    const name = ITEMS[id]?.name ?? id;
    if (n) this.host.note({ text: `${n > 1 ? `${n} ` : ""}${name}`, color: "#ecd27a" });
    if (n < qty) this.host.note({ text: `No room for ${name}`, color: "#ff7a64" });
  }

  private pay(copper: number): void {
    const h = this.host.hero;
    const n = copper < 0 ? -Math.min(h.coins, -copper) : copper;
    h.coins += n;
    if (n) this.host.note({ text: `${n > 0 ? "+" : "−"}${coinText(Math.abs(n))}`, color: "#e0a070" });
  }

  private buy(b: NonNullable<Option["buy"]>): void {
    const price = buyPrice(b.price, this.memory.opinion, this.trading) * (b.qty ?? 1);
    if (this.host.hero.coins < price) return;
    this.pay(-price);
    this.give(b.item, b.qty ?? 1);
  }

  private sell(s: NonNullable<Option["sell"]>): void {
    const h = this.host.hero;
    const n = takeItem(h, s.item, count(h, s.item));
    if (!n) return;
    this.host.note({ text: `−${counted(s.item, n)}`, color: "#c9b994" });
    this.pay(n * sellPrice(s.each, this.memory.opinion, this.trading));
    const up = h.practise("trading", tradeXp(n * (ITEMS[s.item]?.value ?? 0)));
    if (up) this.host.note(up);
  }

  /** Tells the player when an answer changed their opinion. */
  private react(before: number): void {
    const d = this.memory.opinion - before;
    if (!d) this.reaction = null;
    else {
      const strong = Math.abs(d) >= 10;
      const text = d > 0 ? (strong ? `${this.name} liked that a great deal.` : `${this.name} liked that.`)
        : strong ? `${this.name} did not like that at all.` : `${this.name} did not like that.`;
      this.reaction = { text: text + opinionDelta(d), color: d > 0 ? "#a9c77a" : "#e0846f" };
    }
    this.version++;
  }

  /** {name}, {count:<item>}, {coins}, {owed} (what the party owes this person), someone for
   *  hire's {gear} (what they have of their own), {skills} (what they can do), {fee} (what it costs to sign
   *  them on), {wage} and {wergild}, {pay} (a day's wage to work for the player's company), and, out at work for it, {errand} ("We're on
   *  the way to ...") and {have} {pack} ("We've", or "I've", and what they have with them); for someone owed death-fees, {wergild} (the sum) and
   *  {fallen} (for whom); {price:<building>} and {sleeps:<building>} (data/company.ts: what a
   *  building costs, and how many it sleeps, in words); {days:<larger, bed or fixture>} (how long that work takes); an innkeeper's {lodgers} (who is staying and wants work); {daypart}
   *  ("morning", "afternoon", "evening" or "night") and {weekday} ("Tuesday") in a line. */
  private fill(s: string): string {
    return s.replace(/\{(\w+)(?::(\w+))?\}/g, (all, key: string, arg: string | undefined, at: number) => {
      if (key === "name") return this.name;
      if (key === "daypart") return daypart(hourOf(this.host.people.clock));
      if (key === "weekday") return weekdayOf(this.host.people.clock).name;
      if (key === "count" && arg) return String(count(this.host.hero, arg));
      if (key === "price" && arg && BUILDINGS[arg]) return coinText(BUILDINGS[arg].price);
      if (key === "sleeps" && arg && BUILDINGS[arg]) return COUNTS[BUILDINGS[arg].bunks] ?? String(BUILDINGS[arg].bunks);
      if (key === "days" && (arg === "larger" || arg === "bed" || arg === "fixture")) return WORKS[arg].days === 1 ? "a day" : `${COUNTS[WORKS[arg].days]} days`;
      if (key === "coins") return coinText(this.host.hero.coins);
      if (key === "lodgers") return this.host.party.lodgers(this.id);
      if (key === "owed") return coinText(this.owed);
      const due = key === "wergild" || key === "fallen" ? this.host.party.wergildTo(this.id) : null;
      if (due?.amount) return key === "fallen" ? due.names : coinText(due.amount);
      if (workerDef(this.def)) {
        const { party, staff } = this.host;
        if (key === "pay") return coinText(staff.terms(this.id).wage);
        if (key === "errand" || key === "pack" || key === "have") return staff.abroad(this.id)?.[key] ?? all;
        if (key === "gear") {
          const gear = party.gearText(this.id) || "nothing but what I stand in";
          return at ? gear : gear[0].toUpperCase() + gear.slice(1);
        }
        if (key === "skills") return party.skillText(this.id);
        // (One who goes with the player for nothing has a price only as one of the company.)
        if (key === "wergild" && this.def.work) return coinText(this.host.staff.terms(this.id).wergild);
        if (key === "fee" || key === "wage" || key === "wergild") return coinText(party.terms(this.id)[key]);
      }
      return all;
    });
  }
}

/** Small numbers as they are said. */
const COUNTS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** A name with a capital, to begin a line with ("The Net Loft"). */
export function upperFirst(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The `lore` effect as a list of hints told. */
function loreList(l: Effect["lore"]): string[] {
  return l === undefined ? [] : typeof l === "string" ? [l] : l;
}

/** The player knows a recipe that makes this: a dish, a potion at any strength, or the very
 *  regular or strong recipe a written one teaches (recipes.ts teachesKey). */
export function knowsRecipe(p: People, what: string): boolean {
  const key = teachesKey(what);
  if (key) return !!p.journal.recipes[key]?.result;
  return Object.values(p.journal.recipes).some((r) => r.result && (r.result === what || r.result.startsWith(`${what}_`)));
}

/** Whether an hour lies in [from, to), which may run past midnight. */
export function inHours(hour: number, [from, to]: [number, number]): boolean {
  return from <= to ? hour >= from && hour < to : hour >= from || hour < to;
}

/** The part of the day an hour is in, as folk say it. */
export function daypart(hour: number): "morning" | "afternoon" | "evening" | "night" {
  return hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : hour >= 17 && hour < 22 ? "evening" : "night";
}

/** Whether someone made up is at an inn about the player's notice (in a place `kept` for those). */
function waits(p: People, id: string): boolean {
  const stay = p.strangers[id]?.stay;
  return !!stay && !!INNS[stay.inn]?.places[stay.place]?.kept;
}

/** For checking graphs (the people index runs it in development). */
export function checkConversation(id: string, c: Conversation, kinds: readonly string[], doings?: string[], people?: readonly string[]): string[] {
  const errs: string[] = [];
  const nodes = new Set(Object.keys(c.nodes));
  const cond = (where: string, x: Cond | undefined) => {
    if (!x) return;
    for (const k of [x.has && itemQty(x.has)[0], x.lacks].filter(Boolean) as string[]) {
      if (!ITEMS[k]) errs.push(`${id} ${where}: unknown item ${k}`);
    }
    if (x.killed && !kinds.includes(x.killed[0])) errs.push(`${id} ${where}: unknown kind ${x.killed[0]}`);
    if (x.quest) quest(where, x.quest);
    if (x.bunk && !BUILDINGS[x.bunk]) errs.push(`${id} ${where}: unknown building ${x.bunk}`);
    if (x.larger && !BUILDINGS[x.larger[0]]) errs.push(`${id} ${where}: unknown building ${x.larger[0]}`);
    if (x.owns && !BUILDINGS[x.owns[0]]) errs.push(`${id} ${where}: unknown building ${x.owns[0]}`);
    for (const q of [x.noQuest, x.questReady]) if (q !== undefined && !QUESTS[q]) errs.push(`${id} ${where}: unknown quest ${q}`);
    for (const k of [x.knows?.[0], x.skill?.[0], x.skillUnder?.[0]]) if (k !== undefined && !SKILLS[k]) errs.push(`${id} ${where}: unknown skill ${k}`);
    if (x.recipe && !teachable(x.recipe[0])) errs.push(`${id} ${where}: unknown recipe ${x.recipe[0]}`);
    if (x.hour && !x.hour.every((h) => h >= 0 && h <= 24)) errs.push(`${id} ${where}: hours ${JSON.stringify(x.hour)} out of 0 to 24`);
    if (x.at !== undefined && doings && !list(x.at).every((a) => doings.includes(a))) {
      errs.push(`${id} ${where}: at ${JSON.stringify(x.at)}, but their day has only ${doings.join(", ")}`);
    }
    for (const who of [x.dead, x.alive, x.fell, x.hired]) if (who !== undefined && people && !people.includes(who)) errs.push(`${id} ${where}: unknown person ${who}`);
    x.any?.forEach((a) => cond(where, a));
  };
  const quest = (where: string, [q, step]: [string, string]) => {
    if (!QUESTS[q]) errs.push(`${id} ${where}: unknown quest ${q}`);
    else if (step !== "done" && step !== "failed" && !QUESTS[q].steps[step]) errs.push(`${id} ${where}: quest ${q} has no step ${step}`);
  };
  const effect = (where: string, e: Effect | undefined) => {
    if (e?.quest) quest(where, e.quest);
    if (e?.building && BUILDINGS[e.building]?.seller !== id) errs.push(`${id} ${where}: sells building ${e.building}, which is not theirs to sell (data/company.ts)`);
    if (e?.improve && (!BUILDINGS[e.improve[0]] || !isImprovement(e.improve[1]) || !BUILDERS[id]?.includes(e.improve[1]))) errs.push(`${id} ${where}: does work ${e.improve.join(", ")}, which is not theirs (BUILDERS in data/company.ts)`);
    if (e?.employ && !BUILDINGS[e.employ]) errs.push(`${id} ${where}: works at unknown building ${e.employ}`);
    if (e?.teach && !SKILLS[e.teach]) errs.push(`${id} ${where}: teaches unknown skill ${e.teach}`);
    if (e?.boost && !SKILLS[e.boost[0]]) errs.push(`${id} ${where}: gives a lesson in unknown skill ${e.boost[0]}`);
    if (e?.spell && !SPELLS[e.spell]) errs.push(`${id} ${where}: teaches unknown spell ${e.spell}`);
    for (const m of e?.chart ?? []) if (!Object.values(CHARTS).some((c) => c.maps.includes(m))) errs.push(`${id} ${where}: shows unknown map ${m}`);
    if (e?.recipe && !teachable(e.recipe)) errs.push(`${id} ${where}: teaches unknown recipe ${e.recipe}`);
    for (const h of loreList(e?.lore)) if (!HINTS[h]) errs.push(`${id} ${where}: unknown hint ${h}`);
    for (const [kind, kinds] of Object.entries(e?.foe ?? {}) as [string, DamageKind[]][]) {
      const def = (DEFS as Record<string, CharacterDef | undefined>)[kind];
      if (!def) errs.push(`${id} ${where}: tells of unknown creature ${kind}`);
      else for (const by of kinds) if ((def.resist?.[by] ?? 1) === 1) errs.push(`${id} ${where}: ${kind} is neither proof against nor weak to ${by} (resist)`);
    }
    if (typeof e?.join === "string" && !QUESTS[e.join]) errs.push(`${id} ${where}: joins for unknown quest ${e.join}`);
    for (const q of [e?.give, e?.take]) if (q !== undefined && !ITEMS[itemQty(q)[0]]) errs.push(`${id} ${where}: unknown item ${itemQty(q)[0]}`);
  };
  for (const s of c.start) {
    if (!nodes.has(s.goto)) errs.push(`${id} start: no node ${s.goto}`);
    cond("start", s.if);
  }
  for (const [n, node] of Object.entries(c.nodes)) {
    effect(n, node.do);
    for (const l of Array.isArray(node.say) ? node.say : [node.say]) {
      if (typeof l !== "string") cond(n, l.if);
      for (const [m] of (typeof l === "string" ? l : l.text).matchAll(/\{(hue|nature):(\w+)\}/g)) errs.push(`${id} ${n}: ${m}: brewing lore is said in words now (the lore effect)`);
    }
    node.options?.forEach((o, i) => {
      const where = `${n}[${i}]`;
      if (o.goto && !nodes.has(o.goto)) errs.push(`${id} ${where}: no node ${o.goto}`);
      if (o.buy && !ITEMS[o.buy.item]) errs.push(`${id} ${where}: unknown item ${o.buy.item}`);
      if (o.sell && !ITEMS[o.sell.item]) errs.push(`${id} ${where}: unknown item ${o.sell.item}`);
      cond(where, o.if);
      effect(where, o.do);
    });
  }
  return errs;
}
