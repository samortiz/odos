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

import type { CompanionDef, MemberState } from "./party";
import type { GiftMatch, GiftTaste, Reaction } from "./gifts";
import type { ShopDef } from "./shop";
import { Journal, type JournalData } from "./journal";
import { START_HOUR, hourOf, weekdayOf } from "./daytime";
import type { Stop } from "./schedule";
import { type QuestState } from "./quests";
import { QUESTS } from "./data/quests";
import { DEFS } from "./data/creatures";
import type { CharacterDef, DamageKind, SheetKey } from "./defs";
import { ITEMS, Hero, type HeroData, type Note, SAVE_VERSION, SKILLS, type SkillId, type Tool, coinText } from "./rpg";
import { type SpellId } from "./magic";
import { SPELLS } from "./data/spells";
import { HINTS } from "./data/potion_recipes";
import { teachRecipe, teachable } from "./recipes";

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
   *  "hunters_stew" (recipes.ts); any recipe for a potion, at any strength, counts. */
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
  /** This person is owed wages or a share of the loot. */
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
   *  until that quest is done. The person needs a `companion` definition. */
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
  /** Tells what someone (`who`, a person id; the speaker if left out) makes of things as
   *  gifts: item ids or "@groups" (gifts.ts). Kept in the almanac under that person. */
  tastes?: { who?: string } & Partial<Record<Reaction, GiftMatch[]>>;
  /** This person leaves the party (parted on good terms). */
  leave?: true;
  /** The player rents the bed this person lets (their `lets`): theirs for good, to sleep in
   *  any night. Charge for it with `coins`. */
  lodge?: true;
  /** The player pays what this person is owed (as much as the purse holds). */
  pay?: true;
  /** The player promises to pay this member later: a day's grace, at a cost in opinion. */
  wait?: true;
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
   *  spawned as `kind = "adventurer"`, drawn on the explorer's sheet in their own gear. */
  companion?: CompanionDef;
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

/** What someone charges you: up to a quarter off for a friend, a quarter on for an enemy. */
export function buyPrice(price: number, opinion: number): number {
  return Math.max(1, Math.round(price * (1 - opinion / 400)));
}

/** What someone pays you. */
export function sellPrice(each: number, opinion: number): number {
  return Math.max(1, Math.round(each * (1 + opinion / 400)));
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
  /** How they took each thing given them, by item (what the player has learned). */
  gifts?: Record<string, Reaction | "bribe">;
  /** How many of each thing they have been given. */
  given?: Record<string, number>;
  /** The clock when the player last lowered their opinion (a blow, a bad gift): a grudge
   *  fades only after GRUDGE_HOURS from then. */
  soured?: number;
  /** The clock the fading of a grudge has been counted up to. */
  mended?: number;
  /** Their shop's stock, by item: units the player has sold them more than bought (less if
   *  bought), as of a clock (shop.ts, Shop.stock). */
  stock?: Record<string, { n: number; at: number }>;
}

/** Hours after an ill turn before a grudge starts to fade, and gifts are taken again. */
export const GRUDGE_HOURS = 24;
/** Opinion a fading grudge gives back a day, up to the person's own starting opinion (or 0
 *  for one who starts out liking the player): it is gifts and kindness that win them over. */
const GRUDGE_MEND = 8;

const PEOPLE_KEY = "odos.people";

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

/** What every person remembers, and what the world knows. Saved in localStorage. */
export class People {
  all: Record<string, Memory> = {};
  world: string[] = [];
  kills: Record<string, number> = {};
  /** Quests given, by id (quests.ts). */
  /** Where each quest stands. A new game begins with none; a saved game replaces this with
   *  its own. */
  quests: Record<string, QuestState> = {};
  /** Who is in the player's party, in order (party.ts). */
  party: MemberState[] = [];
  /** Companions' gear and bags, by person id, kept after they leave the party. */
  kits: Record<string, Hero> = {};
  /** What the player has found out, for the almanac (journal.ts). */
  journal = new Journal();
  /** The time: game hours since midnight before day 1 (daytime.ts). */
  clock = START_HOUR;
  /** Plants gathered (forage.ts), by map and the plant's prop index: the clock when it has
   *  grown back (a small plant) or bears again (a picked-over shrub or tree). */
  foraged: Record<string, Record<number, number>> = {};
  /** Beds let to the player ("<map>/<place id>"): once paid for, theirs for good. */
  lodgings: string[] = [];
  /** Wild creatures (a map's spawns) that are dead or hurt, by map and spawn slot
   *  ("<group>.<index>"): the clock it died (it comes back a day later), or its HP and the
   *  clock that was noted (it mends while the player is away). A whole, living one has none. */
  wild: Record<string, Record<string, WildState>> = {};
  /** Riding horses left away from home, by their home spawn ("<map>/<group>.<index>"). One
   *  with no entry is at home; an entry a day old is forgotten (it has gone home). */
  horses: Record<string, HorseState> = {};

  /** Whether the player has rented this bed. */
  lodged(bed: string): boolean {
    return this.lodgings.includes(bed);
  }

  static load(): People {
    try {
      return People.from(JSON.parse(localStorage.getItem(PEOPLE_KEY) ?? "null"));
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
    p.party = saved.party ?? [];
    for (const [id, k] of Object.entries(saved.kits ?? {})) {
      const kit = Hero.from(k);
      if (kit) p.kits[id] = kit;
    }
    p.journal = Journal.from(saved.journal);
    if (typeof saved.clock === "number" && Number.isFinite(saved.clock)) p.clock = saved.clock;
    p.foraged = saved.foraged ?? {};
    // Older saves kept one bed for a night: a bed rented then is kept.
    p.lodgings = saved.lodgings ?? (saved.lodging ? [saved.lodging.bed] : []);
    p.wild = saved.wild ?? {};
    p.horses = saved.horses ?? {};
    return p;
  }

  toJSON() {
    const kits: Record<string, HeroData> = {};
    for (const [id, k] of Object.entries(this.kits)) kits[id] = k.toJSON();
    return {
      version: SAVE_VERSION, all: this.all, world: this.world, kills: this.kills,
      quests: this.quests as Record<string, QuestState> | undefined,
      party: this.party as MemberState[] | undefined,
      kits: kits as Record<string, HeroData> | undefined,
      journal: this.journal.toJSON() as JournalData | undefined,
      clock: this.clock as number | undefined,
      foraged: this.foraged as Record<string, Record<number, number>> | undefined,
      lodgings: this.lodgings as string[] | undefined,
      // Older saves only (one bed, for a night): read by from(), never written.
      lodging: undefined as { bed: string; until: number } | null | undefined,
      wild: this.wild as Record<string, Record<string, WildState>> | undefined,
      horses: this.horses as Record<string, HorseState> | undefined,
    };
  }

  save(): void {
    try {
      localStorage.setItem(PEOPLE_KEY, JSON.stringify(this));
    } catch {
      // Not saved (private window or blocked storage); kept for this session.
    }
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
    if (q && q.step !== "done") q.dropped = true;
  }

  /** Takes an abandoned quest up again, where it was left. */
  resumeQuest(id: string): Note | null {
    const q = this.quests[id];
    if (!q?.dropped) return null;
    delete q.dropped;
    return { text: `Quest taken up again: ${QUESTS[id]?.title ?? id}`, color: "#ecd27a" };
  }

  /** Moves a quest to a step; returns a line for the player, or null if nothing changed. */
  setQuest(id: string, step: string): Note | null {
    const def = QUESTS[id];
    const was = this.quests[id];
    if (!def || was?.step === step || was?.step === "done") return null;
    const kill = def.steps[step]?.kill;
    this.quests[id] = { step, ...(kill ? { since: this.killsOf(kill[0]) } : {}) };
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
  /** What someone is doing now, by their day (schedule.ts), or null for those without one. */
  doing(id: string): string | null;
}

/** What a conversation can ask of the party. */
export interface TalkParty {
  has(id: string): boolean;
  /** Room for one more. */
  room(): boolean;
  /** Copper owed to a member. */
  owed(id: string): number;
  join(id: string, quest?: string): void;
  leave(id: string): void;
  pay(id: string): void;
  /** A promise to pay a member later (a day's grace). */
  wait(id: string): void;
}

export interface ShownOption {
  text: string;
  /** Greyed out (shown, but cannot be chosen), with why. */
  off?: string;
  /** Index into the node's options. */
  index: number;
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
  /** A gift has been given (or offered) in this conversation: one a conversation. */
  gifted = false;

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
    this.version++;
  }

  private show(o: Option, index: number): ShownOption {
    const h = this.host.hero;
    let text = this.fill(o.text);
    let off: string | undefined;
    // An answer that costs money says what, after its words: "An ale (1c)".
    const priced = (copper: number) => (text = `${text.replace(/[.,]$/, "")} (${coinText(copper)})`);
    if (o.buy) {
      const price = buyPrice(o.buy.price, this.memory.opinion) * (o.buy.qty ?? 1) + Math.max(0, -(o.do?.coins ?? 0));
      priced(price);
      if (h.coins < price) off = "Not enough money";
      else if (!h.room(o.buy.item)) off = "No room in your bag";
    } else if (o.do?.coins !== undefined && o.do.coins < 0) priced(-o.do.coins);
    if (o.sell) {
      const n = count(h, o.sell.item);
      const each = sellPrice(o.sell.each, this.memory.opinion);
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
    if (c.owed !== undefined && party.owed(this.id) > 0 !== c.owed) return false;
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
      if (n) this.host.note({ text: `−${n > 1 ? `${n} ` : ""}${ITEMS[id]?.name ?? id}`, color: "#c9b994" });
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
    if (e.pay) this.host.party.pay(this.id);
    if (e.wait) this.host.party.wait(this.id);
    if (e.join) this.host.party.join(this.id, typeof e.join === "string" ? e.join : undefined);
    if (e.leave) this.host.party.leave(this.id);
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
    const price = buyPrice(b.price, this.memory.opinion) * (b.qty ?? 1);
    if (this.host.hero.coins < price) return;
    this.pay(-price);
    this.give(b.item, b.qty ?? 1);
  }

  private sell(s: NonNullable<Option["sell"]>): void {
    const h = this.host.hero;
    const n = takeItem(h, s.item, count(h, s.item));
    if (!n) return;
    this.host.note({ text: `−${n > 1 ? `${n} ` : ""}${ITEMS[s.item]?.name ?? s.item}`, color: "#c9b994" });
    this.pay(n * sellPrice(s.each, this.memory.opinion));
  }

  /** Tells the player when an answer changed their opinion. */
  private react(before: number): void {
    const d = this.memory.opinion - before;
    if (!d) this.reaction = null;
    else {
      const strong = Math.abs(d) >= 10;
      const text = d > 0 ? (strong ? `${this.name} liked that a great deal.` : `${this.name} liked that.`)
        : strong ? `${this.name} did not like that at all.` : `${this.name} did not like that.`;
      this.reaction = { text, color: d > 0 ? "#a9c77a" : "#e0846f" };
    }
    this.version++;
  }

  /** {name}, {count:<item>}, {coins}, {owed} (what the party owes this person), {daypart}
   *  ("morning", "afternoon", "evening" or "night") and {weekday} ("Tuesday") in a line. */
  private fill(s: string): string {
    return s.replace(/\{(\w+)(?::(\w+))?\}/g, (all, key: string, arg?: string) => {
      if (key === "name") return this.name;
      if (key === "daypart") return daypart(hourOf(this.host.people.clock));
      if (key === "weekday") return weekdayOf(this.host.people.clock).name;
      if (key === "count" && arg) return String(count(this.host.hero, arg));
      if (key === "coins") return coinText(this.host.hero.coins);
      if (key === "owed") return coinText(this.host.party.owed(this.id));
      return all;
    });
  }
}

/** The `lore` effect as a list of hints told. */
function loreList(l: Effect["lore"]): string[] {
  return l === undefined ? [] : typeof l === "string" ? [l] : l;
}

/** The player knows a recipe that makes this: a dish, or a potion at any strength. */
export function knowsRecipe(p: People, what: string): boolean {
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

/** For checking graphs (the people index runs it in development). */
export function checkConversation(id: string, c: Conversation, kinds: readonly string[], doings?: string[]): string[] {
  const errs: string[] = [];
  const nodes = new Set(Object.keys(c.nodes));
  const cond = (where: string, x: Cond | undefined) => {
    if (!x) return;
    for (const k of [x.has && itemQty(x.has)[0], x.lacks].filter(Boolean) as string[]) {
      if (!ITEMS[k]) errs.push(`${id} ${where}: unknown item ${k}`);
    }
    if (x.killed && !kinds.includes(x.killed[0])) errs.push(`${id} ${where}: unknown kind ${x.killed[0]}`);
    if (x.quest) quest(where, x.quest);
    for (const q of [x.noQuest, x.questReady]) if (q !== undefined && !QUESTS[q]) errs.push(`${id} ${where}: unknown quest ${q}`);
    for (const k of [x.knows?.[0], x.skill?.[0], x.skillUnder?.[0]]) if (k !== undefined && !SKILLS[k]) errs.push(`${id} ${where}: unknown skill ${k}`);
    if (x.recipe && !teachable(x.recipe[0])) errs.push(`${id} ${where}: unknown recipe ${x.recipe[0]}`);
    if (x.hour && !x.hour.every((h) => h >= 0 && h <= 24)) errs.push(`${id} ${where}: hours ${JSON.stringify(x.hour)} out of 0 to 24`);
    if (x.at !== undefined && doings && !list(x.at).every((a) => doings.includes(a))) {
      errs.push(`${id} ${where}: at ${JSON.stringify(x.at)}, but their day has only ${doings.join(", ")}`);
    }
    x.any?.forEach((a) => cond(where, a));
  };
  const quest = (where: string, [q, step]: [string, string]) => {
    if (!QUESTS[q]) errs.push(`${id} ${where}: unknown quest ${q}`);
    else if (step !== "done" && !QUESTS[q].steps[step]) errs.push(`${id} ${where}: quest ${q} has no step ${step}`);
  };
  const effect = (where: string, e: Effect | undefined) => {
    if (e?.quest) quest(where, e.quest);
    if (e?.teach && !SKILLS[e.teach]) errs.push(`${id} ${where}: teaches unknown skill ${e.teach}`);
    if (e?.boost && !SKILLS[e.boost[0]]) errs.push(`${id} ${where}: gives a lesson in unknown skill ${e.boost[0]}`);
    if (e?.spell && !SPELLS[e.spell]) errs.push(`${id} ${where}: teaches unknown spell ${e.spell}`);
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
