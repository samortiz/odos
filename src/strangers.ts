// People made up as they are needed: those for hire who are nobody's neighbour. makeStranger
// puts one together from the lists in data/hirelings.ts (a name, a build and colours, an age, a
// calling and how good they are at it, a temper, skills, spells and gear), and strangerDef
// turns that into a PersonDef like anyone else's, with the conversation in people/hireling.ts.
//
// What was drawn is kept (People.strangers), not how it was drawn, so someone met stays who
// they were when the lists change. Everything that looks a person up by id goes through
// personOf (people/index.ts), which finds them here. Those the player has talked with or hired
// are saved; the rest are forgotten once they are gone (People.forget).

import {
  BLANKETS, BUILDS, BYNAMES, CALLINGS, type Calling, type CallingId, CAPES, DRESS, FROM, GREY_BY, GREY_FROM, GREY_HAIR, HAIR, HOSE, INNS, type Inn, ME_PER_SCHOOL,
  MEN, PLAIN_PIECES, RANKS, type Rank, SHOES, SKINS, TEMPERS, type TemperId, VISITOR_HOURS, WOMEN,
} from "./data/hirelings";
import { PAY } from "./data/hiring";
import { DEFS } from "./data/creatures";
import type { SheetKey } from "./defs";
import { train } from "./hiring";
import { START_ME, type School, type SpellId, cannotCast } from "./magic";
import type { CompanionDef } from "./party";
import { hirelingSays, hirelingTalk } from "./people/hireling";
import { Hero, type Look, type SkillId, type Slot } from "./rpg";
import type { Stop } from "./schedule";
import type { PersonDef } from "./talk";

/** Someone made up, as saved. */
export interface Stranger {
  id: string;
  name: string;
  /** Their sheet's kind, and their colours on it. */
  kind: SheetKey;
  look: Look;
  age: number;
  from: string;
  calling: CallingId;
  rank: Rank;
  temper: TemperId;
  /** Which of two lines is theirs, where there are two. */
  pick: 0 | 1;
  level: number;
  skills: Partial<Record<SkillId, number>>;
  schools?: Partial<Record<School, number>>;
  spells?: SpellId[];
  me?: number;
  worn: Partial<Record<Slot, string>>;
  /** What they ask beside others as good. */
  ask: number;
  /** The inn they hire out from, by its keeper (a person id), and the keeper's name. */
  inn: string;
  keeper: string;
  /** Their place at an inn (visitors.ts): which, and until when (game clock). `from`: they are
   *  still on their way there until then. None: they have moved on, or are with the player. */
  stay?: Stay;
}

export interface Stay {
  /** A key of INNS, and which of its places (one `kept`: they came about the player's notice). */
  inn: string;
  place: number;
  until: number;
  from?: number;
}

export interface StrangerWish {
  /** The inn (a key of INNS) they hire out from; left out, any. It says how likely each rank
   *  and calling is. */
  inn?: string;
  rank?: Rank;
  calling?: CallingId;
  /** They come about work that asks for these: each skill at this level or better, whatever else they can do. */
  aim?: Partial<Record<SkillId, number>>;
  /** Names and ids already taken. */
  taken?: Stranger[];
  keeperName?: (id: string) => string;
}

/** One of a list, or of weighted things. */
const one = <T>(rng: () => number, xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(rng() * xs.length))];
function weighed<T>(rng: () => number, xs: readonly T[], weight: (x: T) => number): T {
  let at = rng() * xs.reduce((n, x) => n + weight(x), 0);
  for (const x of xs) if ((at -= weight(x)) < 0) return x;
  return xs[xs.length - 1];
}
const between = (rng: () => number, [lo, hi]: [number, number]): number => lo + Math.floor(rng() * (hi - lo + 1));

/** The ages a build can be at a rank, or null if it never is. */
function ages(build: (typeof BUILDS)[number], rank: Rank): [number, number] | null {
  const lo = Math.max(build.age[0], RANKS[rank].age[0]);
  const hi = Math.min(build.age[1], RANKS[rank].age[1]);
  return lo <= hi ? [lo, hi] : null;
}

/** What someone of a calling and rank comes with: a weapon if they fight, and so many pieces of armour or
 *  clothes (RANKS, pieces): something on their back, then a shield if they use one, then any. */
function dressFor(rng: () => number, work: Calling, rank: Rank): Partial<Record<Slot, string>> {
  const { body, ...rest } = DRESS[work.dress][rank];
  const worn: Partial<Record<Slot, string>> = {};
  const main = one(rng, work.main?.[rank] ?? [""]);
  if (main) worn.main = main;
  const others = (Object.entries(rest) as [Slot, string[]][]).map((x) => ({ x, at: rng() })).sort((a, b) => a.at - b.at).map(({ x }) => x);
  const off = work.off?.[rank];
  let left = between(rng, work.main ? RANKS[rank].pieces : PLAIN_PIECES);
  for (const [slot, items] of [["body", body!], ...(off ? [["off", off]] : []), ...others] as [Slot, string[]][]) {
    if (left-- <= 0) break;
    worn[slot] = one(rng, items);
  }
  return worn;
}

/** Someone new. */
export function makeStranger(rng: () => number = Math.random, wish: StrangerWish = {}): Stranger {
  const inn = INNS[wish.inn ?? ""] ?? one(rng, Object.values(INNS));
  // Rank first, so experts are as rare as the inn says whatever the callings are.
  const ids = Object.keys(CALLINGS) as CallingId[];
  const ranks = (Object.keys(RANKS) as Rank[]).filter((r) => !wish.calling || CALLINGS[wish.calling].title[r]);
  const aimed = wish.aim && aimAt(rng, inn, wish.aim);
  const rank = aimed?.rank ?? (wish.rank && ranks.includes(wish.rank) ? wish.rank : weighed(rng, ranks, (r) => inn.ranks[r]));
  const calling = aimed?.calling ?? wish.calling ?? weighed(rng, ids.filter((c) => CALLINGS[c].title[rank]), (c) => CALLINGS[c].weight * (inn.callings?.[c] ?? 1));
  const work = CALLINGS[calling];
  const build = weighed(rng, BUILDS.filter((b) => ages(b, rank) && (!work.builds || work.builds.includes(b.kind))), (b) => b.weight);
  const age = between(rng, ages(build, rank)!);
  const temper = weighed(rng, Object.keys(TEMPERS) as TemperId[], (t) => TEMPERS[t].weight);

  const level = between(rng, RANKS[rank].level);
  const main = level + between(rng, RANKS[rank].ahead);
  const share = <K extends string>(of: Partial<Record<K, number>> | undefined): Partial<Record<K, number>> =>
    Object.fromEntries((Object.entries(of ?? {}) as [K, number][]).map(([k, s]) => [k, Math.max(1, Math.round(main * s))])) as Partial<Record<K, number>>;
  const skills = share(work.skills);
  for (const [s, more] of Object.entries(build.knack ?? {}) as [SkillId, number][]) skills[s] = (skills[s] ?? 1) + more;
  for (const [s, least] of Object.entries(wish.aim ?? {}) as [SkillId, number][]) skills[s] = Math.max(skills[s] ?? 1, least + between(rng, AIM_OVER));

  const worn = dressFor(rng, work, rank);
  const { schools, spells, me } = magic(work.spells, share(work.schools), worn, rank);

  // A name nobody else made up has had, for as long as there are any; then one nobody staying
  // at an inn has.
  const names = build.names === "men" ? MEN : build.names === "women" ? WOMEN : [...MEN, ...WOMEN];
  const taken = wish.taken ?? [];
  const unused = (by: Stranger[]) => {
    const called = new Set(by.map((s) => s.name.split(" ")[0]));
    return names.filter((n) => !called.has(n));
  };
  const free = [unused(taken), unused(taken.filter((s) => s.stay)), names].find((l) => l.length)!;
  const name = `${one(rng, free)}${rng() < 0.5 ? ` ${one(rng, BYNAMES)}` : ""}`;
  let id: string;
  do id = `hired_${Math.floor(rng() * 36 ** 5).toString(36).padStart(5, "0")}`;
  while (taken.some((s) => s.id === id));

  const grey = age >= GREY_BY || (age >= GREY_FROM && rng() < (age - GREY_FROM) / (GREY_BY - GREY_FROM));
  return {
    id, name, kind: build.kind, age, calling, rank, temper, level, skills, schools, spells, me, worn, inn: inn.keeper,
    look: { skin: one(rng, SKINS), hair: one(rng, grey ? GREY_HAIR : HAIR), cape: one(rng, CAPES), blanket: one(rng, BLANKETS), hose: one(rng, HOSE), shoes: one(rng, SHOES) },
    from: one(rng, FROM),
    pick: rng() < 0.5 ? 0 : 1,
    ask: Math.round(TEMPERS[temper].ask * (1 + PAY.spread * (2 * rng() - 1)) * 100) / 100,
    keeper: wish.keeperName?.(inn.keeper) ?? inn.keeper,
  };
}

/** How far over what was asked for someone may be in a skill that is not of their calling. */
const AIM_OVER: [number, number] = [0, 2];
/** How much likelier someone is to answer whose calling has a skill that is asked for. */
const AIM_FIT = 3;

/** A calling and rank for someone with these skills: any there is, as common as at the inn, though sooner one that
 *  has them, and of a rank whose best skill is about as good as what is asked for. */
function aimAt(rng: () => number, inn: Inn, aim: Partial<Record<SkillId, number>>): { calling: CallingId; rank: Rank } {
  const asked = Object.entries(aim) as [SkillId, number][];
  const need = Math.max(1, ...asked.map(([, n]) => n));
  const all = (Object.keys(CALLINGS) as CallingId[]).flatMap((calling) => {
    const c = CALLINGS[calling];
    const fit = asked.reduce((n, [s]) => n * ((c.skills[s] ?? 0) >= 0.5 ? AIM_FIT : 1), c.weight * (inn.callings?.[calling] ?? 1));
    return (Object.keys(c.title) as Rank[]).map((rank) => {
      const { level: [, top], ahead: [, most] } = RANKS[rank];
      // (A rank never seen at the inn comes too, if nobody less would do.)
      return { calling, rank, weight: (fit * (inn.ranks[rank] + 1)) / (1 + Math.max(0, need - top - most)) ** 6 };
    });
  });
  return weighed(rng, all, (x) => x.weight);
}

/** The spells someone with these schools (and what they wear) knows: the first they would have
 *  learned, and then the hardest they can cast. */
function magic(all: SpellId[] | undefined, schools: Partial<Record<School, number>>, worn: Partial<Record<Slot, string>>, rank: Rank): Pick<Stranger, "schools" | "spells" | "me"> {
  if (!all) return {};
  const me = START_ME + ME_PER_SCHOOL * Math.max(...Object.values(schools));
  const kit = new Hero();
  kit.worn = { ...worn };
  train(kit, { look: {}, level: 1, skills: {}, schools, spells: all, me, worn, says: {} });
  kit.me = kit.maxMe;
  const can = all.filter((s) => !cannotCast(kit, s));
  const most = RANKS[rank].spells;
  return { schools, me, spells: can.length > most ? [can[0], ...can.slice(can.length - most + 1)] : can };
}

const defs = new WeakMap<Stranger, PersonDef>();

/** Someone made up, as a person like any other. */
export function strangerDef(s: Stranger): PersonDef {
  let def = defs.get(s);
  if (!def) defs.set(s, (def = define(s)));
  return def;
}

const days = new Map<string, Stop[]>();

/** The day of whoever has a place at an inn (the same stops each time: living.ts tells one stop
 *  from the next by identity). */
export function visitorDay(inn: string, place: number): Stop[] {
  const key = `${inn}/${place}`;
  let day = days.get(key);
  if (!day) {
    const at = INNS[inn].places[place];
    const h = VISITOR_HOURS[place % VISITOR_HOURS.length];
    const sit = (from: number): Stop => ({ from, at: at.seat, doing: "seat", sit: true });
    day = [sit(h.up), { from: h.out, at: at.walk, doing: "walk", wander: 4, acts: ["talk"] }, sit(h.back), { from: h.bed, at: at.bed, sleep: true }];
    days.set(key, day);
  }
  return day;
}

function define(s: Stranger): PersonDef {
  const work = CALLINGS[s.calling];
  const companion: CompanionDef = {
    look: s.look, level: s.level, skills: s.skills, schools: s.schools, spells: s.spells, me: s.me, worn: s.worn,
    paid: true, ask: s.ask, inn: s.inn, pride: TEMPERS[s.temper].pride,
    says: hirelingSays(s.temper),
  };
  return {
    name: s.name,
    title: `${work.title[s.rank]}, ${s.age}`,
    opinion: TEMPERS[s.temper].opinion,
    looks: { kind: s.kind },
    // As long as they have a place at an inn, and have got there.
    get day() {
      return s.stay && s.stay.from === undefined && INNS[s.stay.inn]?.places[s.stay.place] ? visitorDay(s.stay.inn, s.stay.place) : undefined;
    },
    ties: [{ who: s.inn, is: "keeps the inn they hire out from" }],
    companion,
    gifts: work.gifts,
    talk: hirelingTalk(s),
  };
}

// ------------------------------------------------------------------ finding them

let source: () => Record<string, Stranger> = () => ({});

/** Where personOf finds them: the game's People (its `strangers`), whichever is in play. */
export function strangersFrom(where: () => Record<string, Stranger>): void {
  source = where;
}

export function strangerOf(id: string): PersonDef | undefined {
  const s = source()[id];
  return s && strangerDef(s);
}

/** Everyone made up whom the player may come across, by id. */
export function strangersNow(): [string, PersonDef][] {
  return Object.values(source()).map((s) => [s.id, strangerDef(s)]);
}

/** Faults in the lists: names someone already has, inns kept by nobody. The people made from
 *  them are checked as anyone is (people/index.ts). */
export function checkStrangers(people: Record<string, PersonDef>): string[] {
  const errs: string[] = [];
  const used = new Set(Object.values(people).map((p) => p.name.split(" ")[0]));
  for (const n of [...MEN, ...WOMEN]) if (used.has(n)) errs.push(`hirelings: the name ${n} is someone's already`);
  for (const [inn, { keeper }] of Object.entries(INNS)) if (!people[keeper]) errs.push(`hirelings: the inn ${inn} is kept by unknown person ${keeper}`);
  for (const b of BUILDS) if (!DEFS[b.kind]) errs.push(`hirelings: a build of unknown kind ${b.kind}`);
  return errs;
}

/** One of every calling at every rank it has, several times over, for checking. */
export function sampleStrangers(rng: () => number, each = 6): Stranger[] {
  return (Object.keys(CALLINGS) as CallingId[]).flatMap((calling) =>
    (Object.keys(CALLINGS[calling].title) as Rank[]).flatMap((rank) => Array.from({ length: each }, () => makeStranger(rng, { calling, rank }))));
}
