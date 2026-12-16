// The schedules outings work to: a plan of one or more days, which then repeats, each day a list of
// steps in order. Their shapes, when each step happens (timing: the ledger goes by it, and the desk
// shows it), and what is wrong with one (faults). Docs: docs/company.md, Schedules.
//
// Not to be confused with src/schedule.ts, which is about people's days.
//
// Hours in a step are of its day (7.5 is half past seven). A step with a `from` is not begun before
// it, and one with an `until` is over by it: the outing goes to a step's place as soon as the one
// before is done, and waits there. Only "go" waits first and sets off at its `from`.

import { BUILDINGS, COMPANY } from "../data/company";
import { INNS } from "../data/hirelings";
import type { Pt } from "../mapdata";
import { type Mode, keyResult } from "../recipes";
import { ITEMS } from "../rpg";

/** A point on an outdoor map, in the map's own metres. */
export interface Spot {
  map: string;
  at: Pt;
}
/** One picked on the map, with a name to call it by. */
export type Named = Spot & { name: string };
/** Somewhere that stays where it is: picked on the map, one of the player's buildings, or an inn
 *  (INNS in data/hirelings.ts). */
export type FixedPlace = Named | { building: string } | { inn: string };
/** A place as a step names it: one of those, or wherever somebody's day has them (a person id). */
export type PlaceRef = FixedPlace | { who: string };

/** In place of a building's id: the one the outing works from. */
export const HOME = "home";

/** So many of a thing, or all there are. */
export interface GoodsWish {
  item: string;
  n: number | "all";
}

/** The same, to buy or to sell: for at most (or at least) so much copper apiece, and when selling,
 *  how many to hold on to. */
export interface TradeWish extends GoodsWish {
  limit?: number;
  keep?: number;
}

/** Where an outing spends the night: a building of the player's, an inn, or a camp. */
export type Lodging = string | { inn: string } | { camp: Named };

/** Work that is done about a place until an hour. `only`: what is wanted (wishes.ts): by item, by kind
 *  ("kind:root", "hue:green"), and for fishing where to cast ("haunt:deep"); all of it, if left out. */
export type WorkKind = "forage" | "fish" | "chop" | "hunt";

export type Step = { from?: number; until?: number } & (
  | { do: "go"; to: PlaceRef }
  | { do: Exclude<WorkKind, "hunt">; at: Named; range: number; only?: string[] }
  /** `only`: kinds of creature, or "kind:monster"; any game, if left out (danger.ts, hunted).
   *  `dress`: false to leave the carcasses lying. Over at its hour, or when there is no more. */
  | { do: "hunt"; at: Named; range: number; only?: string[]; dress?: false }
  | { do: "pickup"; at: string; goods: GoodsWish[]; coins?: number }
  /** `found`: all but what they picked up on the way out. */
  | { do: "dropoff"; at: string; goods: "all" | "found" | GoodsWish[]; coins?: boolean }
  /** Recipes the player knows (their keys in the journal; none chosen yet, if left out), until there are
   *  `n` of each thing they make (several for one thing are so many ways to it), or any the player knows, until there are `n` in all; or, with "all", for as long as there is
   *  something to make them of. From the building's store and what they carry. `keep`: so many of a thing
   *  are left in the store. No pot is begun that would not be done by potsEnd. */
  | { do: Mode; at: string; recipes?: string[] | "any"; n: number | "all"; keep?: Record<string, number | "all"> }
  | { do: "buy"; who: string; goods: TradeWish[] }
  | { do: "sell"; who: string; goods: "found" | TradeWish[] }
  | { do: "wait" }
  | { do: "rest"; at: Lodging });
export type StepOf<K extends Step["do"]> = Extract<Step, { do: K }>;
export type WorkStep = StepOf<WorkKind>;
export type PotStep = StepOf<Mode>;
export type DealStep = StepOf<"buy" | "sell">;

export interface Plan {
  id: string;
  name: string;
  days: Step[][];
}

export const isWork = (s: Step): s is WorkStep => s.do === "forage" || s.do === "fish" || s.do === "chop" || s.do === "hunt";

export const isPot = (s: Step): s is PotStep => s.do === "brew" || s.do === "cook";
export const isDeal = (s: Step): s is DealStep => s.do === "buy" || s.do === "sell";

/** Where a step is done; null for one done wherever they are. */
export function placeOfStep(s: Step): PlaceRef | null {
  if (s.do === "wait") return null;
  if (s.do === "go") return s.to;
  if (isWork(s)) return s.at;
  if (isDeal(s)) return { who: s.who };
  return s.do === "rest" ? lodgingPlace(s.at) : { building: s.at };
}

export function lodgingPlace(at: Lodging): FixedPlace {
  return typeof at === "string" ? { building: at } : "camp" in at ? at.camp : at;
}

/** The building a name in a step stands for, for an outing that works from `home`. */
export const buildingOf = (name: string, home: string) => (name === HOME ? home : name);

/** "7:05". */
export function clockText(hour: number): string {
  const m = Math.round((((hour % 24) + 24) % 24) * 60) % 1440;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

/** When a step happens, in hours from its day's midnight. */
export interface Timing {
  leave: number;
  arrive: number;
  begin: number;
  /** When it is over (work may be done sooner: a patch runs out). */
  end: number;
  /** It can't be done: it would be over before they were there. */
  late?: true;
}

/** What a step asks for besides its own hours. */
export interface Trip {
  /** How long it is to its place. */
  hours: number;
  /** The hour of the day before which it can't be begun (a shopkeeper gets up). */
  ready?: number;
  /** How long it takes, for a step with no end of its own. */
  takes?: number;
}

/** The hour a step at the pot is over by, if it must be: its own, or bedtime for people told to make all they can. */
export function potsEnd(s: PotStep): number {
  return s.until ?? (s.n === "all" ? 24 + COMPANY.dayStart - COMPANY.sleep : Infinity);
}

/** When a step happens, for an outing done with the one before at `t`. */
export function timing(s: Step, t: number, { hours, ready = 0, takes = 0 }: Trip): Timing {
  const leave = s.do === "go" ? Math.max(t, s.from ?? 0) : t;
  const arrive = leave + hours;
  const begin = s.do === "go" ? arrive : Math.max(arrive, s.from ?? 0, ready);
  if (s.do === "wait") return { leave, arrive, begin: t, end: Math.max(t, s.until ?? t) };
  const by = isPot(s) ? potsEnd(s) : Infinity;
  if (begin >= by) return { leave, arrive, begin, end: begin, late: true };
  if (!isWork(s)) return { leave, arrive, begin, end: Math.min(begin + takes, by) };
  const end = s.until ?? begin;
  return begin >= end ? { leave, arrive, begin, end: begin, late: true } : { leave, arrive, begin, end };
}

/** The hour an outing's day begins: COMPANY.dayStart, unless the first step says sooner, or is to set
 *  off or wait at some hour of its own. */
export function dayBegins(steps: Step[]): number {
  const first = steps[0];
  if (first?.from === undefined) return COMPANY.dayStart;
  return first.do === "go" ? first.from : Math.min(first.from, COMPANY.dayStart);
}

/** What is wrong with a step, whatever the time and the outing; null if nothing is. */
export function stepFault(s: Step, last: boolean, owns: (building: string) => boolean): string | null {
  if (s.do === "rest" && !last) return "The day ends with a rest: nothing can come after it";
  if (last && s.do !== "rest") return "A day must end with a rest";
  const place = placeOfStep(s);
  if (place && "building" in place && place.building !== HOME && (!BUILDINGS[place.building] || !owns(place.building))) return "That building is not yours";
  if (place && "inn" in place && !INNS[place.inn]) return "There is no such inn";
  if (isPot(s)) {
    if (!s.recipes?.length) return `Choose what they are to ${s.do}`;
    if (s.recipes !== "any" && s.recipes.some((key) => !keyResult(key))) return "There is no such recipe";
    if (s.n !== "all" && !(s.n >= 1)) return "Say how many they are to make";
    if (s.from !== undefined && s.until !== undefined && s.until <= s.from) return "It is over before it begins";
  }
  if (isDeal(s)) {
    if (!s.who) return `Choose whom they are to ${s.do === "buy" ? "buy from" : "sell to"}`;
    if (!s.goods.length) return `Choose what they are to ${s.do}`;
  }
  if (s.do === "wait" && s.until === undefined) return "Say until when they are to wait";
  if (isWork(s)) {
    if (s.until === undefined) return "Say until when they are to work";
    if (s.from !== undefined && s.until <= s.from) return "It is over before it begins";
    if (!(s.range >= COMPANY.range.least && s.range <= COMPANY.range.most)) return `The range is from ${COMPANY.range.least} to ${COMPANY.range.most} m`;
  }
  if (s.do === "pickup" && !s.goods.length && !s.coins) return "Choose what they are to pick up";
  if (s.do === "dropoff" && Array.isArray(s.goods) && !s.goods.length && !s.coins) return "Choose what they are to leave";
  if ((s.do === "pickup" || s.do === "dropoff" || isDeal(s)) && Array.isArray(s.goods) && s.goods.some((g) => !ITEMS[g.item])) return "There is no such thing";
  return null;
}

/** A step in the desk's timetable: when, and what is wrong. */
export interface Row {
  step: Step;
  timing?: Timing;
  /** Where it is done from here on. */
  fault?: string;
  /** Something to know, though it can be done. */
  warning?: string;
}

/** A day worked out: each step's times, and the hour the outing is at rest (null if it never is). */
export interface Timetable {
  rows: Row[];
  rest: number | null;
}

/**
 * A day's steps with their times, for an outing that begins it at `t` (an hour of the day). `trip` says
 * what it is to do a step from where the one before was, being done with that at an hour: null where
 * there is no way, why it can't be done, or undefined while that is not known yet (then the rows from
 * there on have no times).
 */
export function timetable(steps: Step[], t: number, owns: (building: string) => boolean, trip: (step: number, t: number) => Trip | string | null | undefined): Timetable {
  let known = true;
  let rest: number | null = null;
  const rows = steps.map((step, i): Row => {
    const fault = stepFault(step, i === steps.length - 1, owns) ?? undefined;
    if (!known || fault) return { step, fault };
    const far = trip(i, t);
    if (far === undefined) {
      known = false;
      return { step };
    }
    if (far === null) return { step, fault: "There is no way there on foot" };
    if (typeof far === "string") return { step, fault: far };
    const at = timing(step, t, far);
    if (at.late) return { step, timing: at, fault: `They would not be there until ${clockText(at.begin)}` };
    t = at.end;
    if (step.do === "rest") rest = at.begin;
    const late = step.from !== undefined && step.do !== "wait" && (step.do === "go" ? at.leave : at.begin) > step.from + 0.01;
    return { step, timing: at, ...(late ? { warning: step.do === "go" ? `They can't set off until ${clockText(at.leave)}` : `They are there at ${clockText(at.arrive)}, after it should have begun` } : {}) };
  });
  return { rows, rest: known ? rest : null };
}
