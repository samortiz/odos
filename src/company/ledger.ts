// What the company's people do, worked out from the clock alone: no characters, and none of the maps
// they are in need be loaded. Docs: docs/company.md, Schedules.
//
// Each outing (whoever set out together) has its own clock (Outing.at), and so has everyone at home (Employee.at). `tend`
// takes whichever is furthest behind, has it do its next small thing (set out, one plant, one cast, one way walked),
// moves its clock on by as long as that takes, and so on until all have caught up with the player's. A thing is done, and
// what it gives is in the pack, at the clock it is begun. So it makes no odds whether the clock crept or leapt there.
//
// Chance is seeded by the outing, the day and the count of rolls (Shift.rolls), never Math.random or
// the game's own, so a day comes out the same however it is got to, and after loading a save.
//
// The rules of the work are the player's own (work.ts), at each one's level, and the plants and water
// are the same ones (People.foraged, People.fished). On top is one rate for each kind of work
// (COMPANY.rates).

import { BUILDINGS, COMPANY } from "../data/company";
import { DISHES } from "../data/dishes";
import { INNS } from "../data/hirelings";
import { PLANTS, WOOD } from "../data/plants";
import { BUNDLES } from "../data/shops";
import { hourOf } from "../daytime";
import type { SheetKey } from "../defs";
import { partsOf, plantLoads } from "../forage";
import { mulberry32 } from "../map";
import { fightsByMagic } from "../membermagic";
import type { Pt } from "../mapdata";
import { Market, type Ware } from "../market";
import { PEOPLE, personOf } from "../people";
import { keyResult, CRAFT_SKILL, type Mode, type Outcome, craft, craftXp, isIngredient, mix, potFor } from "../recipes";
import { FISH_WAIT, type Hero, ITEMS, type SkillId, TREE_LOADS, biteScale, castReach, coinText, fishLand, pickFish, workScale } from "../rpg";
import { stopNow, stopsOf } from "../schedule";
import { type People, tradeXp } from "../talk";
import { morning, paceOf, seed } from "./character";
import { type Haul, biteSecs, chopSecs, cutWood, gather, gatherSecs, landFish, regrowHours } from "../work";
import type { WorkPlant, WorkWater } from "../workdata";
import { type Company, type Employee, type Fight, type Goods, type LineMore, type Outing, type Report, type Shift, outingId } from "./company";
import { type Beast, Danger, type HuntStep, type Met, beastsText, hunted } from "./danger";
import { type Sums, type Alert, foldBooks, worth } from "./report";
import { Routes, hoursOf } from "./routes";
import type { Staff } from "./staff";
import { whereabouts } from "./whereabouts";
import {
  type DealStep, HOME, type PlaceRef, type PotStep, type Spot, type Step, type StepOf, type TradeWish, type Trip, type WorkKind,
  type WorkStep, buildingOf, dayBegins, isDeal, isPot, isWork, placeOfStep, potsEnd, stepFault, timing,
} from "./schedule";
import { castWanted, wanted } from "./wishes";

/** What the ledger needs from the game. */
export interface LedgerHost {
  people: People;
  /** Someone's kit (Party.kit). */
  kit(id: string): Hero;
  /** Whether a plant (by its prop name) is a small one, gone once it is gathered. */
  small(name: string): boolean;
  /** A plant is being gathered, until a clock: it goes from the ground, if its map is about. */
  picked(map: string, index: number, until: number): void;
  /** Whether a map is about (its plants are then let grow back by Trades.regrow). */
  placed(map: string): boolean;
  /** Who is out has changed. */
  moved(): void;
  staff: Pick<Staff, "health" | "wound" | "mended" | "mourn" | "died" | "steady" | "out" | "slipped" | "minds">;
  /** A wild creature out of a map's spawns has been hurt (or killed, at 0 HP): the one about, if its map is. */
  wild(map: string, slot: string, hp: number): void;
  /** An outing has met some creatures: whether the player could see it, so that it is to be fought for real
   *  (Outing.fight; `aids`: they come to the help of those), and whether one begun so still is. */
  sees(c: Outing, f: Fight, aids?: Outing): boolean;
  fighting(c: Outing): boolean;
  /** Seconds a clip of the explorer's sheet takes, and how fast people on it run, metres a second. */
  clip(state: string): number;
  readonly run: number;
}

export const addTo = (goods: Goods, item: string, n: number) => {
  goods[item] = (goods[item] ?? 0) + n;
};

const dist = (a: Pt, x: number, y: number) => Math.hypot(x - a[0], y - a[1]);
const walkSecs = (metres: number) => metres / COMPANY.pace;

/** Why someone can't do a kind of work; null if they can. */
export function unable(id: string, kit: Hero, work: WorkKind): string | null {
  if (work !== "forage" && personOf(id).companion?.child) return "is too young for it";
  if (work === "fish") return kit.skill("fishing") < 1 ? "can't fish" : kit.hasTool("rod") || [...kit.ready, ...kit.bag].some((s) => s && ITEMS[s.id]?.tool === "rod") ? null : "has no rod";
  if (work === "chop") return kit.skill("woodcutting") < 1 ? "can't cut wood" : kit.hasTool("axe") ? null : "has no axe";
  if (work === "hunt") return kit.armed || fightsByMagic(kit) ? null : "has no weapon";
  return null;
}

const DID: Record<WorkKind | Mode, string> = { forage: "Foraged", fish: "Fished", chop: "Cut wood", hunt: "Hunted", brew: "Brewed", cook: "Cooked" };
const DOING: Record<WorkKind | Mode, string> = { forage: "Foraging", fish: "Fishing", chop: "Cutting wood", hunt: "Hunting", brew: "Brewing", cook: "Cooking" };

/** How often, in hours, they look whether a shopkeeper is up. */
const UP = 0.25;
const total = (goods: Goods) => Object.values(goods).reduce((a, b) => a + b, 0);

/** What a shop sells to anyone: not what it keeps for the player's friends, or offers for a reason. */
export const openWares = (who: string): Ware[] => (PEOPLE[who]?.shop?.sells ?? []).filter((w) => !w.if && w.opinion === undefined);

/** How many a pot of a recipe makes (its key). */
const makesOf = (key: string) => DISHES[keyResult(key) ?? ""]?.makes ?? 1;
/** Recipes (their keys) by what they make. */
export function byMake(keys: string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const key of keys) {
    const item = keyResult(key);
    if (item) out.set(item, [...(out.get(item) ?? []), key]);
  }
  return out;
}

/** A pot's work is reckoned no further ahead than so many hours. */
export const RECKON = 48;

type Hand = NonNullable<Shift["hands"]>[string];

/** What became of one try at a piece of work: how long until the next, or that there is no more. */
type Try = { hours: number; at?: Pt } | "time" | "bare";

/** Those at home who are the next to set out together, and the day they set out on. */
interface Leaving {
  ids: string[];
  day: number;
  at: number;
  steps: Step[];
}

export class Ledger {
  /** The company, as it was when its outings' ways had all been looked up ahead of time, so that
   *  nothing need be waited for on the road. */
  private primed: { company: Company; revision: number } | null = null;
  /** Plants and trees in reach of a place, by the place and range. */
  private readonly near = new Map<string, WorkPlant[]>();

  readonly danger: Danger;

  constructor(readonly host: LedgerHost, readonly routes: Routes) {
    this.danger = new Danger({
      host, routes,
      write: (c, from, to, text, more) => this.write(c, from, to, text, more, false),
      enter: (c, sums) => this.enter(c, sums),
      tell: (c, clock, kind, text, who) => this.tell(c, clock, kind, text, who),
      unpack: (c, item, n) => this.unpack(c, item, n),
      roll: (c, s) => this.roll(c, s),
      risk: (c) => this.risk(c),
      posts: (c, clock) => whereabouts(this, c, clock)?.posts ?? {},
      resume: (c, met, at) => this.resume(c, met, at),
    });
  }

  private get people(): People {
    return this.host.people;
  }

  private get company(): Company {
    return this.people.company;
  }

  /** Looks up every way in every schedule that is kept, so that the work data for them is fetched now. */
  private prime(): void {
    const { company } = this;
    if (this.primed?.company === company && this.primed.revision === company.revision) return;
    let all = true;
    const kept = [
      ...Object.values(company.outings).map((c) => ({ building: c.building, plan: c.plan, from: c.where })),
      ...[...new Map(company.staff().map((e) => [`${e.building}/${e.plan}`, e])).values()].map((e) => ({ building: e.building, plan: e.plan, from: this.routes.door(e.building) })),
    ];
    for (const { building, plan, from: start } of kept) {
      let from = start;
      for (const s of (plan ? company.plans[plan]?.days ?? [] : []).flat()) {
        const p = placeOfStep(s);
        if (!p || stepFault(s, s.do === "rest", (b) => company.owns(b))) continue;
        // (A shopkeeper may be met anywhere they go.)
        const to = "who" in p ? this.haunts(p.who) : [this.routes.spot(p, building)];
        for (const at of to) if (this.routes.way(from, at) === undefined) all = false;
        from = to[0] ?? from;
      }
    }
    if (all) this.primed = { company, revision: company.revision };
  }

  // ------------------------------------------------------------ the clock

  /** Catches every outing up to a clock. False when one of them must wait for a map's work data that
   *  is on its way: nothing later may be done until it has come. */
  tend(clock: number): boolean {
    this.prime();
    // The player has gone from a fight that was being fought for real: the rest of it is worked out.
    for (const c of Object.values(this.company.outings)) {
      if (!c.fight || this.host.fighting(c)) continue;
      if (!this.routes.work(c.fight.map)) return !this.routes.loading;
      this.danger.finish(c);
    }
    for (;;) {
      const home = this.leaving();
      let next: Outing | null = null;
      let at = home?.at ?? Infinity;
      for (const c of Object.values(this.company.outings)) {
        const t = this.due(c);
        if (t < at) [next, at] = [c, t];
      }
      if (at > clock) return true;
      if (!next) this.setOut(home!);
      else if (!next.shift) this.goOn(next);
      else if (!this.step(next, next.shift)) return !this.routes.loading;
    }
  }

  /** The clock that everything before is settled: the player's, or that of whoever is furthest behind
   *  it. Plants and water are kept as they were until then. */
  settled(clock: number): number {
    return Math.min(clock, this.leaving()?.at ?? Infinity, ...Object.values(this.company.outings).map((c) => this.due(c)));
  }

  private due(c: Outing): number {
    if (c.fight) return Infinity;
    return c.shift ? c.at : this.next(c).at;
  }

  /** The next day of a schedule after one day, and not before another, for people worked out to a clock; null if it
   *  has nothing in it. */
  private dayAfter(days: Step[][] | undefined, from: number, after: number, clock: number): { day: number; at: number; steps: Step[] } | null {
    if (!days?.some((d) => d.length)) return null;
    for (let day = Math.max(after + 1, from, Math.floor(clock / 24)); ; day++) {
      const steps = days[(day - from) % days.length];
      if (steps.length) return { day, at: Math.max(clock, day * 24 + dayBegins(steps)), steps };
    }
  }

  /** The day an outing that is away for the night goes on with: home, with nothing more to do. */
  private next(c: Outing): { day: number; at: number; steps: Step[] } {
    const { plans } = this.company;
    const days = c.plan && this.keepers(c).length ? plans[c.plan]?.days : undefined;
    return this.dayAfter(days, c.planFrom, c.day, c.at) ?? { day: c.day + 1, at: Math.max(c.at, (c.day + 1) * 24 + COMPANY.dayStart), steps: [{ do: "rest", at: HOME }] };
  }

  /** Those of an outing who still keep its schedule, and go with the others in it. */
  private keepers(c: Outing): string[] {
    const { employees } = this.company;
    return c.out.filter((id) => employees[id].plan === c.plan && (!employees[id].alone || c.out.length === 1));
  }

  /** The next day someone at home sets out on; null if there is none. */
  private morning(e: Employee): { day: number; at: number; steps: Step[] } | null {
    return this.dayAfter(e.plan ? this.company.plans[e.plan]?.days : undefined, e.planFrom, e.day, e.at);
  }

  /** Whoever at home is the next to set out, with those who go with them. */
  private leaving(): Leaving | null {
    const { company } = this;
    const out = new Set<string>();
    // Schedules whose others are away: those who go with them wait until they are home.
    const away = new Set<string>();
    for (const c of Object.values(company.outings)) {
      for (const id of c.out) {
        out.add(id);
        const e = company.employees[id];
        if (c.plan && !e.alone && e.plan === c.plan) away.add(`${c.building}/${c.plan}`);
      }
    }
    let first: (Leaving & { e: Employee }) | null = null;
    for (const e of company.staff()) {
      if (!e.plan || out.has(e.id) || (!e.alone && away.has(`${e.building}/${e.plan}`))) continue;
      const next = this.morning(e);
      if (!next) continue;
      if (!first || next.at < first.at) first = { ids: [e.id], e, ...next };
      else if (next.at === first.at && next.day === first.day && !e.alone && !first.e.alone && e.plan === first.e.plan && e.building === first.e.building && e.planFrom === first.e.planFrom) first.ids.push(e.id);
    }
    return first;
  }

  // ------------------------------------------------------------ a day

  /** A day begins for some who are at home: they set out together, but for those who can't or won't. */
  private setOut({ ids, day, at, steps }: Leaving): void {
    const { company } = this;
    const { staff } = this.host;
    const all = ids.map((id) => company.employees[id]);
    for (const e of all) {
      staff.mended(e.id, at);
      e.day = day;
      e.at = at;
    }
    foldBooks(company, day);
    const [{ building, plan, planFrom }] = all;
    // Those badly hurt stay in their beds.
    const hurt = ids.filter((id) => {
      const { hp, max } = staff.health(id, at);
      return hp < max * COMPANY.danger.home;
    });
    const up = this.rise(day, ids.filter((id) => !hurt.includes(id)));
    const out = up.out.length ? up.out : ids;
    const backs = out.flatMap((id) => company.employees[id].back ?? []);
    const c: Outing = { id: outingId(out), building, out, plan, planFrom, at, day, where: this.routes.door(building), pack: {}, supplies: {}, purse: 0, ...(backs.length ? { back: Math.max(...backs) } : {}) };
    company.reports.push({ outing: c.id, name: names(out), day, lines: [] });
    if (hurt.length) this.write(c, at, at, `${names(hurt)} stayed at home, hurt`, { bad: true, by: hurt });
    if (up.absent.length) this.write(c, at, at, `${names(up.absent)} did not turn up`, { bad: true, by: up.absent }, false);
    for (const id of up.absent) this.tell(c, at, "absent", `${personOf(id).name} did not turn up for work`, id);
    if (!up.out.length) return;
    company.outings[c.id] = c;
    this.begin(c, steps, up.slack);
    if (!up.late.length) return;
    c.at += up.hours;
    this.write(c, at, c.at, up.late.length < out.length ? `Waited for ${names(up.late)} to be ready` : "Set out late", { bad: true, by: up.late.length < out.length ? out.filter((id) => !up.late.includes(id)) : out }, false);
  }

  /** The next day begins for an outing that has slept away from home. Those who are to keep another schedule now, or to go
   *  by themselves, leave it and go home. */
  private goOn(c: Outing): void {
    const { company } = this;
    const { day, at, steps } = this.next(c);
    const keep = this.keepers(c);
    const off = c.out.filter((id) => !keep.includes(id));
    if (!keep.length) c.plan = undefined;
    else if (off.length) {
      c.out = keep;
      const o: Outing = { id: outingId(off), building: c.building, out: off, planFrom: c.planFrom, at: c.at, day: c.day, where: c.where, pack: {}, supplies: {}, purse: 0, rest: c.rest, open: c.open, back: c.back };
      company.outings[o.id] = o;
    }
    c.at = at;
    c.day = day;
    for (const id of c.out) this.host.staff.mended(id, at);
    foldBooks(company, day);
    company.reports.push({ outing: c.id, name: names(c.out), day, lines: [] });
    this.begin(c, steps, []);
  }

  private begin(c: Outing, steps: Step[], slack: string[]): void {
    const { at } = c;
    c.rest = undefined;
    c.open = undefined;
    c.shift = { day: c.day, steps: structuredClone(steps), step: 0, got: {}, cut: {}, rolls: 0, ...(slack.length ? { slack } : {}) };
    // Too little sleep, at home or away.
    if (c.back !== undefined && at - c.back < COMPANY.sleep - 0.01) {
      c.shift.tired = true;
      for (const id of c.out) this.host.staff.minds(id, COMPANY.character.unslept);
      this.write(c, at, at, `Set out short of sleep, with ${Math.round(at - c.back)} hours of it`, { bad: true });
    }
    this.regrown(at);
    this.host.moved();
  }

  /** People get up, as each of them is to be counted on: who goes out, who keeps the others waiting and how long,
   *  whose heart is not in it, and who does not turn up. */
  private rise(day: number, ids: string[]): { out: string[]; late: string[]; hours: number; slack: string[]; absent: string[] } {
    const { staff } = this.host;
    const up = { out: [] as string[], late: [] as string[], hours: 0, slack: [] as string[], absent: [] as string[] };
    for (const id of ids) {
      const slip = morning(id, day, staff.steady(id));
      if (slip) staff.slipped(id, slip.slip, day);
      if (slip?.slip === "absent") {
        up.absent.push(id);
        continue;
      }
      staff.out(id);
      up.out.push(id);
      if (slip?.slip === "slack") up.slack.push(id);
      if (slip?.slip === "late") {
        up.late.push(id);
        up.hours = Math.max(up.hours, slip.hours);
      }
    }
    return up;
  }

  /** Forgets plants picked on maps that are not about, once they have grown back. */
  private regrown(clock: number): void {
    for (const [map, picked] of Object.entries(this.people.foraged)) {
      if (this.host.placed(map)) continue;
      for (const [k, until] of Object.entries(picked)) if (until <= clock) delete picked[+k];
      if (!Object.keys(picked).length) delete this.people.foraged[map];
    }
  }

  private report(c: Outing): Report | undefined {
    return this.company.reports.filter((r) => r.outing === c.id && r.day === c.day).at(-1);
  }

  /** Money and goods of an outing's, in the books. */
  private enter(c: Outing, sums: Partial<Sums>): void {
    this.company.enter(c.day, { building: c.building, outing: c.id, name: names(c.out) }, sums);
  }

  private tell(c: Outing, clock: number, kind: Alert["kind"], text: string, who?: string): void {
    this.company.tell(clock, { kind, text, outing: c.id, building: c.building, ...(who ? { who } : {}) });
  }

  /** Writes a line in an outing's report. What went wrong is an alert too, unless the one who writes has seen to
   *  that (`alert`). */
  private write(c: Outing, from: number, to: number, text: string, { by = c.out, ...more }: LineMore = {}, alert = true): void {
    if (more.bad && alert) this.tell(c, from, "wrong", `${names(c.out)}: ${text}`);
    const round = (v: number) => Math.round(v * 100) / 100;
    const report = this.report(c);
    if (!report) return;
    const { lines } = report;
    const who = names(by);
    // In the order things began: what befell them in the midst of something comes after it.
    let i = lines.length;
    while (i && lines[i - 1].from > round(from)) i--;
    if (lines.length >= COMPANY.lines) return;
    lines.splice(i, 0, { from: round(from), to: round(to), text, ...(who && who !== report.name ? { who } : {}), ...more });
  }

  /** Chance, for an outing's next throw of it. */
  private roll(c: Outing, s: Shift): () => number {
    return mulberry32(seed(c.id, s.day, s.rolls++));
  }

  /** The same for what they run into: apart, so that a fight changes nothing else of their day. */
  private risk(c: Outing): () => number {
    const { shift: s } = c;
    return mulberry32(seed(`${c.id}!`, c.day, s ? (s.risks = (s.risks ?? 0) + 1) : Math.floor(c.at * 1000)));
  }

  /** On to the next step: the outing's clock is where this one left it. */
  private done(s: Shift): true {
    s.step++;
    s.leave = s.arrive = s.begin = s.end = s.hands = s.walk = s.look = s.hunt = s.pots = undefined;
    s.got = {};
    s.each = undefined;
    return true;
  }

  /** The next small thing an outing does. False if it can't be known yet. */
  private step(c: Outing, s: Shift): boolean {
    // (A day always ends in a rest; one that doesn't, or whose rest can't be had, ends at home.)
    const step: Step = s.steps[s.step] ?? { do: "rest", at: HOME };
    const before = (why: string) => {
      this.write(c, c.at, c.at, why, { bad: true });
      return this.done(s);
    };
    if (s.begin === undefined) {
      const fault = stepFault(step, s.step >= s.steps.length - 1, (b) => this.company.owns(b));
      if (fault) return before(fault);
      if (isWork(step)) {
        const why = c.out.map((id) => unable(id, this.host.kit(id), step.do));
        if (why.every((w) => w)) return before(`${DID[step.do]} nothing: ${c.out.map((id, i) => `${personOf(id).name} ${why[i]}`).join(", ")}`);
      }
      const midnight = s.day * 24;
      let trip = this.trip(step, c.where, midnight, c.at - midnight, c.building, c.out);
      if (trip === undefined) return false;
      if (typeof trip === "string") return before(trip);
      if (!trip) {
        // Nowhere to go but where they are: never stuck for good.
        if (step.do !== "rest") return before(`There was no way to ${this.placeName(step, c)}`);
        trip = { to: c.where, hours: 0 };
      }
      const { to } = trip;
      const t = timing(step, c.at - midnight, trip);
      if (t.late) return before(`Too late for ${this.placeName(step, c)}: they would not have been there in time`);
      s.leave = midnight + t.leave;
      s.arrive = midnight + t.arrive;
      s.begin = midnight + t.begin;
      s.end = midnight + t.end;
      s.walk = { from: c.where, to, hours: trip.hours, passed: 0 };
      c.at = s.leave;
      return true;
    }
    if (s.walk) return this.walk(c, s, step, s.walk);
    if (isWork(step)) return this.work(c, s, step);
    if (isPot(step)) return this.pot(c, s, step);
    if (isDeal(step)) {
      this.deal(c, step);
      c.at = s.end!;
    } else if (step.do === "pickup") this.pickUp(c, step);
    else if (step.do === "dropoff") this.dropOff(c, step);
    else if (step.do === "wait") c.at = s.end!;
    else if (step.do === "rest") {
      c.shift = undefined;
      if (typeof step.at === "string" && buildingOf(step.at, c.building) === c.building) {
        for (const id of c.out) this.host.staff.mended(id, c.at);
        // (Coming home is not written down: the report keeps what was got and what went wrong.)
        this.company.comeHome(c);
        this.host.moved();
      } else {
        this.lodge(c, step);
        c.back = c.at;
      }
      return true;
    }
    return this.done(s);
  }

  /** On the way to a step's place: past whatever has its ground along it, and then there. */
  private walk(c: Outing, s: Shift, step: Step, w: NonNullable<Shift["walk"]>): boolean {
    const name = `${this.placeName(step, c)}${isDeal(step) ? ` (${this.routes.mapName(w.to.map)})` : ""}`;
    if (w.hours > 0) {
      const way = this.routes.way(w.from, w.to);
      if (way === undefined) return false;
      const near = way ? this.danger.along(way)[w.passed] : undefined;
      if (near) {
        // (What has held them up is in `arrive` already.)
        const at = s.arrive! - (1 - near.part) * w.hours;
        if (at > c.at) {
          c.at = at;
          return true;
        }
        w.passed++;
        const met = this.danger.pass(c, s, near, this.placeName(step, c));
        return !met || met === "seen" || !c.out.length || this.metOnWay(c, s, step, near.spot, met);
      }
    }
    // (They are on the way until they are there.)
    if (s.arrive! > c.at) {
      c.at = s.arrive!;
      return true;
    }
    c.where = w.to;
    s.walk = undefined;
    if (isWork(step) && s.begin! >= s.end!) {
      this.write(c, s.arrive!, s.arrive!, `Too late for ${name}: they were held up`, { bad: true });
      c.at = s.arrive!;
      return this.done(s);
    }
    c.at = s.begin!;
    return true;
  }

  /** They have met something on the way, and go on, or turn back from where they are. */
  private metOnWay(c: Outing, s: Shift, step: Step, at: Spot, met: Met): true {
    c.at += met.hours;
    s.arrive! += met.hours;
    const late = Math.max(0, s.arrive! - s.begin!);
    s.begin! += late;
    if (!isWork(step) && step.do !== "wait") s.end! += late;
    if (!met.turnBack || s.off) return true;
    this.write(c, s.leave!, c.at, `Turned back on the way to ${this.placeName(step, c)}`, { bad: true }, false);
    c.where = at;
    return this.flee(c, s);
  }

  /** What a step's work gave, a line for each one who gathered anything, with what they gathered: from its
   *  beginning `until`, its text ending in `left` (", until then"). */
  private workLines(c: Outing, s: Shift, step: WorkStep, until: number, left: string): void {
    const at = `${DID[step.do]} at ${step.at.name}${left}`;
    for (const [id, goods] of Object.entries(s.each ?? {})) if (Object.keys(goods).length) this.write(c, s.begin!, until, at, { goods, by: [id] });
  }

  /** What a hunt gave: a line for each kind killed, and one for each thing they have from it. */
  private huntLines(c: Outing, s: Shift, step: HuntStep, until: number, left: string): void {
    const at = step.at.name;
    for (const [kind, n] of Object.entries(s.hunt?.bagged ?? {})) {
      if (n > 0) this.write(c, s.begin!, until, `Hunted at ${at}${left}: killed ${beastsText(new Array<SheetKey>(n).fill(kind as SheetKey))}`);
    }
    for (const [item, n] of Object.entries(s.got)) this.write(c, until, until, `Brought back from the hunt: ${ITEMS[item].name}`, { goods: { [item]: n } });
  }

  /** Something gathered by one of them at work: in the pack, and theirs in the report. */
  private gathered(c: Outing, s: Shift, id: string, item: string, n: number): void {
    addTo(c.pack, item, n);
    addTo(s.got, item, n);
    addTo(((s.each ??= {})[id] ??= {}), item, n);
  }

  /** Something has come on them at work. */
  private metAtWork(c: Outing, s: Shift, step: WorkStep, met: Met): true {
    c.at += met.hours;
    for (const x of Object.values(s.hands ?? {})) if (!x.done) x.until = Math.max(x.until, c.at - met.hours) + met.hours;
    if (!met.turnBack) return true;
    this.workLines(c, s, step, c.at - met.hours, ", until then");
    return this.flee(c, s);
  }

  /** A fight that was fought for real is over: what there is to show for it, where they are now, and how
   *  the day goes on. */
  fought(c: Outing, how: "won" | "fled", at: Spot): void {
    if (c.fight) this.resume(c, this.danger.over(c, c.fight, how), at);
  }

  private resume(c: Outing, met: Met, at: Spot): void {
    const f = c.fight;
    const s = c.shift;
    c.fight = undefined;
    if (!f || !s || !c.out.length) return;
    const step: Step = s.steps[s.step] ?? { do: "rest", at: HOME };
    const now = f.since + met.hours;
    if (s.hunt && step.do === "hunt") {
      c.at = f.since;
      this.metHunting(c, s, step, met);
    } else if (s.hands && isWork(step)) {
      c.at = f.since;
      this.metAtWork(c, s, step, met);
    } else if (s.walk && f.since >= s.leave!) {
      c.at = f.since;
      this.metOnWay(c, s, step, at, met);
    } else if (met.turnBack && !s.off) {
      c.at = now;
      c.where = at;
      this.flee(c, s);
    } else if (s.begin !== undefined) {
      // They were only waiting: for the hour to leave, or to begin.
      const late = Math.max(0, now - (s.walk ? s.leave! : s.begin));
      if (s.walk) s.leave! += late;
      if (s.walk) s.arrive! += late;
      s.begin += late;
      if (!isWork(step)) s.end! += late;
      c.at = Math.max(c.at, now);
    }
  }

  /** Some creatures have set on an outing where the player can see it (or it on them), without waiting for
   *  chance to have a say. */
  beset(c: Outing, clock: number, at: Spot, beasts: Beast[]): Fight {
    const s = c.shift;
    const step = s?.steps[s.step];
    const where = !s || !step ? `at ${c.rest ?? "their rest"}` : s.walk ? `on the way to ${this.placeName(step, c)}` : `at ${this.placeName(step, c)}`;
    return this.danger.beset(c, clock, at, where, beasts);
  }

  /** The player has told an outing to leave off and come home, from where they are. */
  recall(c: Outing, clock: number, at: Spot): void {
    if (!c.out.length || c.fight) return;
    if (c.shift) {
      const { shift: s } = c;
      const step = s.steps[s.step];
      if (step && isWork(step) && step.do !== "hunt" && !s.walk) this.workLines(c, s, step, clock, ", until then");
      else if (step?.do === "hunt" && s.hunt && !s.walk) this.huntLines(c, s, step, clock, ", until then");
    } else {
      for (const id of c.out) this.host.staff.mended(id, clock);
      c.shift = { day: c.day, steps: [{ do: "rest", at: HOME }], step: 0, got: {}, cut: {}, rolls: 0 };
    }
    c.rest = undefined;
    c.open = undefined;
    c.at = clock;
    c.where = at;
    this.write(c, clock, clock, "Told by you to come home");
    this.flee(c, c.shift, HOME);
  }

  /** They have had enough: the rest of the day is off, and they make for where they were told to: home, unless they all
   *  have the same orders. */
  private flee(c: Outing, s: Shift, to?: string): true {
    const told = new Set(c.out.map((id) => this.danger.orders(id).fallBack));
    const name = to ?? (told.size === 1 ? [...told][0] : HOME);
    const at = this.company.owns(buildingOf(name, c.building)) ? name : HOME;
    s.off = true;
    s.steps = [...s.steps.slice(0, s.step + 1), { do: "dropoff", at, goods: "found" }, { do: "rest", at }];
    return this.done(s);
  }

  /** Where a step is done, as it is said. */
  placeName(step: Step, c: Outing): string {
    const p = placeOfStep(step);
    return p ? this.nameOf(p, c.building) : "where they were";
  }

  nameOf(p: PlaceRef, home: string): string {
    if ("building" in p) return BUILDINGS[buildingOf(p.building, home)].name;
    if ("inn" in p) return innName(p.inn);
    return "who" in p ? PEOPLE[p.who].name : p.name;
  }

  // ------------------------------------------------------------ getting there

  /** What it is to do a step for people who are somewhere at an hour of the day that began at `midnight`,
   *  and where it will be done: null if there is no way there, why it can't be done, or undefined while
   *  that can't be known. */
  trip(step: Step, from: Spot, midnight: number, t: number, home: string, ids: string[]): (Trip & { to: Spot }) | string | null | undefined {
    const place = placeOfStep(step);
    if (!place) return { to: from, hours: 0 };
    const takes = isPot(step) ? this.potHours(step, ids, home) : isDeal(step) ? COMPANY.trade.time : undefined;
    if ("who" in place) {
      const met = this.meet(place.who, from, midnight + t, midnight + Math.max(t, step.from ?? 0));
      return met && typeof met !== "string" ? { to: met.to, hours: met.hours, ready: met.ready - midnight, takes } : met;
    }
    const to = isWork(step) ? this.ground(step) : this.routes.spot(place, home);
    if (!to) return undefined;
    const way = this.routes.way(from, to);
    return way && { to, hours: way.hours, takes };
  }

  /** Why nobody of the player's can do business with someone; null if they can. */
  private refusal(who: string): string | null {
    const { people } = this;
    const { name } = PEOPLE[who];
    const m = people.memory(who, PEOPLE[who]);
    if (m.dead) return `${name} is dead`;
    if (people.party.some((p) => p.id === who)) return `${name} is away with you`;
    return m.opinion <= COMPANY.trade.shunned ? `${name} will have nothing to do with your people` : null;
  }

  /** Where a shopkeeper will be when an outing that leaves a place at a clock comes to them, and when they can
   *  begin: not before `earliest`, and once the shopkeeper is up. */
  private meet(who: string, from: Spot, leave: number, earliest: number): { to: Spot; hours: number; ready: number } | string | null | undefined {
    const no = this.refusal(who);
    if (no) return no;
    const p = PEOPLE[who];
    let t = earliest;
    // They go where the shopkeeper is, and if that is elsewhere by the time they come, there.
    for (let i = 0; i < 6; i++) {
      let up = t;
      let stop = stopNow(p, up);
      while (stop?.sleep && up < t + 24) stop = stopNow(p, (up += UP));
      const to = stop && !stop.sleep && this.routes.outside(stop.at);
      if (!to) break;
      const way = this.routes.way(from, to);
      if (!way) return way;
      const there = Math.max(leave + way.hours, earliest);
      const ready = Math.max(there, up);
      const then = stopNow(p, ready);
      if (then === stop) return ready - there > COMPANY.trade.wait ? `${p.name} would be asleep by the time they came` : { to, hours: way.hours, ready };
      t = ready;
    }
    return `${p.name} is not to be found`;
  }

  /** Everywhere someone is in their days when they are up, as places out of doors to go to. */
  haunts(who: string): Spot[] {
    const at = new Map<string, Spot>();
    for (const s of stopsOf(PEOPLE[who] ?? {})) {
      const to = !s.sleep && this.routes.outside(s.at);
      if (to) at.set([to.map, ...to.at].join(), to);
    }
    return [...at.values()];
  }

  // ------------------------------------------------------------ goods

  private pickUp(c: Outing, step: Extract<Step, { do: "pickup" }>): void {
    const b = buildingOf(step.at, c.building);
    const short: string[] = [];
    for (const { item, n } of step.goods) {
      const had = this.company.take(b, item, n === "all" ? Infinity : n);
      if (had) {
        addTo(c.pack, item, had);
        addTo(c.supplies, item, had);
      }
      if (n !== "all" && had < n) short.push(`${ITEMS[item].name} (${had} of ${n})`);
    }
    const coins = step.coins ? -this.company.till(b, -step.coins) : 0;
    c.purse += coins;
    if (step.coins && coins < step.coins) short.push(`money (${coinText(coins)} of ${coinText(step.coins)})`);
    const at = BUILDINGS[b].name;
    if (short.length) this.write(c, c.at, c.at, `There was too little at ${at}: ${short.join(", ")}`, { bad: true });
  }

  private dropOff(c: Outing, step: Extract<Step, { do: "dropoff" }>): void {
    const b = buildingOf(step.at, c.building);
    const left: Goods = {};
    const list = Array.isArray(step.goods) ? step.goods.map(({ item, n }): [string, number] => [item, n === "all" ? Infinity : n])
      : Object.entries(c.pack).map(([item, n]): [string, number] => [item, step.goods === "all" ? n : n - (c.supplies[item] ?? 0)]);
    for (const [item, want] of list) {
      const n = Math.min(want, c.pack[item] ?? 0);
      if (n <= 0) continue;
      addTo(left, item, n);
      this.company.put(b, item, n);
      this.unpack(c, item, n);
    }
    const coins = step.coins ? this.company.till(b, c.purse) : 0;
    c.purse -= coins;
    // Only a drop-off with nothing to leave is written down.
    if (!Object.keys(left).length && !coins) this.write(c, c.at, c.at, `Had nothing to unload at ${BUILDINGS[b].name}`);
  }

  /** Takes so many of a thing out of the pack (Company.unpack). */
  unpack(c: Outing, item: string, n: number): void {
    this.company.unpack(c, item, n);
  }

  /** The best of some people at a skill. */
  best(ids: string[], skill: SkillId): { id: string; level: number } | null {
    let best: { id: string; level: number } | null = null;
    for (const id of ids) {
      const level = this.host.kit(id).skill(skill);
      if (!best || level > best.level) best = { id, level };
    }
    return best;
  }

  // ------------------------------------------------------------ the pot

  /** The recipes a step at the pot may be for, what is worth most first if it is to be any that the player knows. */
  private recipes(step: PotStep): string[] {
    if (step.recipes !== "any") return step.recipes ?? [];
    const worth = (key: string) => ITEMS[keyResult(key)!].value * makesOf(key);
    return this.known(step.do).sort((a, b) => worth(b) - worth(a) || a.localeCompare(b));
  }

  /** The recipes of a kind that the player knows, by their keys. */
  known(mode: Mode): string[] {
    return Object.entries(this.people.journal.recipes).filter(([key, r]) => r.result && r.mode === mode && keyResult(key)).map(([key]) => key);
  }

  /** What a building's store has for the pot, but for what is to be left there. */
  private larder(step: PotStep, home: string): Map<string, number> {
    const have = new Map<string, number>();
    for (const [item, n] of Object.entries(this.company.goods([buildingOf(step.at, home)]))) {
      const keep = step.keep?.[item] ?? 0;
      if (isIngredient(item) && keep !== "all" && n > keep) have.set(item, n - keep);
    }
    return have;
  }

  /** The next pot of a step, from what there is: of several things, the one fewest are made of yet. Those that
   *  can't be made go in `pots.out`. Null when all is made, or nothing more can be; "late" when there is only no
   *  time for what could be, in the `left` hours that someone has at so many hours a pot (`takes`). */
  private nextPot(step: PotStep, pots: NonNullable<Shift["pots"]>, have: Map<string, number>, left = Infinity, takes: (out: Outcome & { ok: true }) => number = () => 0): { key: string; items: string[]; out: Outcome & { ok: true } } | "late" | null {
    const any = step.recipes === "any";
    const made = (key: string) => pots.made[keyResult(key)!] ?? 0;
    const most = step.n === "all" ? Infinity : step.n;
    if (any && total(pots.made) >= most) return null;
    const open = this.recipes(step).filter((key) => !pots.out.includes(key) && (any || made(key) < most));
    if (!any) open.sort((a, b) => made(a) - made(b));
    let late = false;
    for (const key of open) {
      const { items } = potFor(key, have);
      const out = items && mix(step.do, items);
      if (!out?.ok) pots.out.push(key);
      else if (takes(out) <= left) return { key, items: items!, out };
      else late = true;
    }
    return late ? "late" : null;
  }

  /** What a building's store would make in a step at the pot, as it is now: how many, and how long that takes
   *  somebody of a level (no further than RECKON hours). Kept, for the desk asks all the time. */
  potsOf(step: PotStep, home: string, level: number): { n: number; hours: number } {
    const have = this.larder(step, home);
    const key = JSON.stringify([step.do, step.recipes === "any" ? this.known(step.do) : step.recipes, step.recipes === "any", step.n, level, [...have]]);
    let sum = this.reckoned.get(key);
    if (!sum) {
      sum = { n: 0, hours: 0 };
      const pots: NonNullable<Shift["pots"]> = { made: {}, out: [] };
      for (let pot = this.nextPot(step, pots, have); pot && pot !== "late" && sum.hours < RECKON; pot = this.nextPot(step, pots, have)) {
        for (const item of pot.items) have.set(item, have.get(item)! - 1);
        addTo(pots.made, keyResult(pot.key)!, pot.out.qty);
        sum.n += pot.out.qty;
        sum.hours += this.overPot(pot.out.item, pot.out.qty, CRAFT_SKILL[step.do], level);
      }
      if (this.reckoned.size > 50) this.reckoned.clear();
      this.reckoned.set(key, sum);
    }
    return sum;
  }
  private readonly reckoned = new Map<string, { n: number; hours: number }>();

  /** How long a step at the pot should take, for some people: what is asked for by number, as if there were
   *  enough to make it of; as much as there is, as the store stands. */
  private potHours(step: PotStep, ids: string[], home: string): number {
    const skill = CRAFT_SKILL[step.do];
    const level = this.best(ids, skill)?.level ?? 1;
    const { n, recipes } = step;
    if (n === "all" || recipes === "any") return this.potsOf(step, home, level).hours;
    return [...byMake(recipes ?? []).values()].reduce((sum, [key]) => sum + Math.ceil(n / makesOf(key)) * this.overPot(keyResult(key), makesOf(key), skill, level), 0);
  }

  /** How long someone stands over a pot that makes so many of a thing: what is worth more takes longer. */
  overPot(makes: string | null, n: number, skill: "cooking" | "brewing", level: number): number {
    const pot = COMPANY.pot[skill === "cooking" ? "cook" : "brew"];
    return (pot.any + ((makes ? ITEMS[makes].value : 0) * n) / pot.per) * workScale(skill, level);
  }

  /** One pot, by the best of them at it, of what is in the building's store (but for what is to be kept)
   *  and what they carry; or the end of it, when enough is made, there is nothing to make more of, or no time. */
  private pot(c: Outing, s: Shift, step: PotStep): true {
    const b = buildingOf(step.at, c.building);
    const have = this.larder(step, c.building);
    for (const [item, n] of Object.entries(c.pack)) have.set(item, (have.get(item) ?? 0) + n);
    const pots = (s.pots ??= { made: {}, out: [] });
    const skill = CRAFT_SKILL[step.do];
    const hand = this.best(c.out, skill)!;
    const pace = paceOf(s, [hand.id]);
    const next = this.nextPot(step, pots, have, s.day * 24 + potsEnd(step) - c.at, (o) => this.overPot(o.item, o.qty, skill, hand.level) / pace);
    if (!next || next === "late") {
      this.potOver(c, s, step, hand.id, have, next === "late");
      return this.done(s);
    }
    const { key, items, out } = next;
    for (const item of items) {
      if (c.pack[item]) this.unpack(c, item, 1);
      else this.company.take(b, item, 1);
    }
    const got = craft(items, out, hand.level, this.roll(c, s));
    addTo(c.pack, got.item, got.qty);
    this.enter(c, { got: ITEMS[got.item].value * got.qty, gone: items.reduce((n, i) => n + ITEMS[i].value, 0) - (got.saved ? ITEMS[got.saved].value : 0) });
    addTo(s.got, got.item, got.qty);
    addTo(pots.made, keyResult(key)!, got.qty);
    if (got.saved) this.company.put(b, got.saved, 1);
    this.host.kit(hand.id).practise(skill, craftXp(got));
    c.at += this.overPot(got.item, DISHES[got.item]?.makes ?? 1, skill, hand.level) / pace;
    return true;
  }

  /** They are done at the pot: what came of it, and what is short of what was asked for, and why. */
  private potOver(c: Outing, s: Shift, step: PotStep, hand: string, have: Map<string, number>, late: boolean): void {
    const at = BUILDINGS[buildingOf(step.at, c.building)].name;
    const { made } = s.pots!;
    const some = total(made) > 0;
    if (some) this.write(c, s.begin!, c.at, `${DID[step.do]} at ${at}`, { goods: s.got, by: [hand] });
    const { n } = step;
    const none = `${DID[step.do]} nothing at ${at}`;
    // (Told to make all they can, they have, if they made anything.)
    if (n === "all" && some) return;
    const ways = byMake(step.recipes === "any" ? [] : this.recipes(step));
    const short = step.recipes === "any" ? (n !== "all" && total(made) >= n ? [] : ["any"]) : [...ways.keys()].filter((item) => n === "all" || (made[item] ?? 0) < n);
    if (!short.length) return;
    if (late) return this.write(c, c.at, c.at, some ? `There was no time to make more at ${at}` : `${none}: there was no time`, { bad: true });
    if (step.recipes === "any") return this.write(c, c.at, c.at, some ? `No more could be made at ${at}, of what there was` : `${none}: there was not enough for any recipe you know`, { bad: true });
    const why = short.map((item) => {
      const keys = ways.get(item)!;
      const { lack } = potFor(keys[0], have);
      const needs = keys.length > 1 ? "there was not enough for any of its recipes" : lack.length ? `it needs ${lack.join(", ")}` : "what there was would have made something else";
      return short.length > 1 ? `${ITEMS[item].name}: ${needs}` : needs;
    });
    this.write(c, c.at, c.at, `${some ? `No more could be made at ${at}` : none}: ${why.join("; ")}`, { bad: true });
  }

  // ------------------------------------------------------------ trade

  /** A shop as some people of the player's find it at a clock: the best trader among them does the
   *  talking, to someone who neither likes nor dislikes them. */
  market(who: string, ids: string[], clock: number): Market {
    const def = PEOPLE[who];
    return new Market({ def: def.shop!, memory: this.people.memory(who, def), opinion: 0, trading: this.best(ids, "trading")?.level ?? 1, clock });
  }

  private deal(c: Outing, step: DealStep): void {
    const { name } = PEOPLE[step.who];
    const no = this.refusal(step.who);
    if (no) return this.write(c, c.at, c.at, no, { bad: true });
    const market = this.market(step.who, c.out, c.at);
    const moved: Goods = {};
    const why: string[] = [];
    const before = c.purse;
    if (step.do === "buy") for (const g of step.goods) this.buy(c, step.who, market, g, moved, why);
    else {
      const found = (): TradeWish[] => Object.entries(c.pack).map(([item, n]) => ({ item, n: n - (c.supplies[item] ?? 0) })).filter((g) => g.n > 0 && market.offer(g.item) !== null);
      for (const g of step.goods === "found" ? found() : step.goods) this.sell(c, market, g, moved, why);
      const worth = Object.entries(moved).reduce((n, [item, k]) => n + k * ITEMS[item].value, 0);
      if (worth) this.host.kit(this.best(c.out, "trading")!.id).practise("trading", tradeXp(worth));
    }
    const [made, goods] = [c.purse - before, worth(moved)];
    this.enter(c, step.do === "buy" ? { out: -made, got: goods } : { in: made, gone: goods });
    const end = c.at + COMPANY.trade.time;
    const [did, to] = step.do === "buy" ? ["Bought", "from"] : ["Sold", "to"];
    if (total(moved)) this.write(c, c.at, end, `${did} ${to} ${name}, for ${coinText(Math.abs(c.purse - before))}`, { goods: moved });
    else this.write(c, c.at, end, `${did} nothing ${to} ${name}`, { bad: true });
    if (why.length) this.write(c, end, end, why.join("; "), { bad: true });
  }

  /** Buys so many of a thing, one after another (or by the bundle), while it is not too dear and the money
   *  lasts. */
  private buy(c: Outing, who: string, market: Market, { item, n, limit }: TradeWish, moved: Goods, why: string[]): void {
    const ware = openWares(who).find((w) => w.item === item);
    if (!ware) return void why.push(`${ITEMS[item].name}: not for sale to them`);
    let left = n === "all" ? 0 : n;
    while (left > 0) {
      const stock = market.stock(item);
      const lots = (ITEMS[item].ammo ? BUNDLES.filter((b) => b.of <= left).map((b) => ({ of: b.of, cost: market.bundleAt(ware, b.of, stock) })) : [])
        .concat({ of: 1, cost: market.askAt(ware, stock) }).sort((a, b) => a.cost / a.of - b.cost / b.of);
      const lot = lots.find((l) => l.cost <= c.purse);
      const cheapest = lots[0];
      if (limit !== undefined && (lot ?? cheapest).cost / (lot ?? cheapest).of > limit) return void why.push(`${ITEMS[item].name}: up to ${coinText(Math.ceil(cheapest.cost / cheapest.of))} apiece, more than they were to pay`);
      if (!lot) return void why.push(`${ITEMS[item].name}: the money ran out, with ${moved[item] ?? 0} of ${n} bought`);
      c.purse -= lot.cost;
      market.shift(item, -1);
      addTo(c.pack, item, lot.of);
      addTo(moved, item, lot.of);
      left -= lot.of;
    }
  }

  /** Sells so many of a thing, one after another, while it fetches enough. */
  private sell(c: Outing, market: Market, { item, n, limit, keep }: TradeWish, moved: Goods, why: string[]): void {
    const had = Math.max(0, (c.pack[item] ?? 0) - (keep ?? 0));
    if (!had) return void why.push(`${ITEMS[item].name}: none to sell`);
    for (let left = n === "all" ? had : Math.min(n, had); left > 0; left--) {
      const each = market.offer(item);
      if (each === null) return void why.push(`${ITEMS[item].name}: not wanted`);
      if (limit !== undefined && each < limit) return void why.push(`${ITEMS[item].name}: down to ${coinText(each)} apiece, less than they were to take`);
      c.purse += each;
      market.shift(item, 1);
      this.unpack(c, item, 1);
      addTo(moved, item, 1);
    }
  }

  // ------------------------------------------------------------ nights away

  /** A night somewhere else than at home: at an inn if they can pay for beds, or in the open. */
  private lodge(c: Outing, step: StepOf<"rest">): void {
    const at = step.at;
    let text = `Rested at ${this.placeName(step, c)}`;
    let bad: true | undefined;
    c.rest = this.placeName(step, c);
    for (const id of c.out) this.host.staff.mended(id, c.at);
    if (typeof at === "object" && "inn" in at) {
      const inn = INNS[at.inn];
      const cost = inn.bed * c.out.length;
      const { opinion } = this.people.memory(inn.keeper, PEOPLE[inn.keeper]);
      const why = opinion <= COMPANY.trade.shunned ? `${PEOPLE[inn.keeper].name} would not have them at ${c.rest}` : c.purse < cost ? `They had not the ${coinText(cost)} for beds at ${c.rest}` : null;
      if (why) [text, bad, c.rest, c.open] = [`${why}: they slept in the open`, true, `a camp by ${c.rest}`, true];
      else {
        c.purse -= cost;
        this.enter(c, { out: cost });
        text += `, ${coinText(cost)} for beds`;
      }
    } else if (typeof at === "object") [text, c.rest, c.open] = [`Camped at ${c.rest}`, `a camp at ${c.rest}`, true];
    if (bad) for (const id of c.out) this.host.staff.minds(id, COMPANY.character.open);
    // A night as planned is not written down; one that went wrong is.
    if (bad) this.write(c, c.at, c.at, text, { bad });
  }

  // ------------------------------------------------------------ work

  /** One try by whoever in the outing is free first, or the end of the work. */
  private work(c: Outing, s: Shift, step: WorkStep): boolean {
    const ground = this.ground(step);
    if (!ground || !this.routes.work(ground.map)) return false;
    if (step.do === "hunt") return this.hunt(c, s, step);
    s.hands ??= Object.fromEntries(c.out.filter((id) => !unable(id, this.host.kit(id), step.do)).map((id) => [id, { until: s.begin!, at: ground.at }]));
    const free = Object.entries(s.hands).filter(([, h]) => !h.done).sort(([, a], [, b]) => a.until - b.until)[0];
    if (!free) {
      // All done: at the hour, or as soon as the last has nothing left to do.
      const until = Math.max(s.begin!, ...Object.values(s.hands).map((h) => h.until));
      const none = !Object.keys(s.got).length;
      const bare = until < s.end! - 1e-6;
      // (Nothing is written down before its hour: they may yet be set on.)
      const over = bare ? Math.max(c.at, until) : s.end!;
      if (over > c.at) {
        c.at = over;
        return true;
      }
      c.at = over;
      const at = step.at.name;
      if (none) this.write(c, s.begin!, c.at, `${DID[step.do]} at ${at}, for nothing`, { by: Object.keys(s.hands), bad: true });
      else this.workLines(c, s, step, c.at, bare ? ", until there was no more to be had" : "");
      if (bare && !none) this.tell(c, c.at, "bare", `${names(c.out)} found no more to be had at ${at}`);
      return this.done(s);
    }
    const [id, h] = free;
    s.look ??= s.begin! + COMPANY.danger.every;
    if (s.look <= h.until && s.look < s.end!) {
      if (s.look > c.at) {
        c.at = s.look;
        return true;
      }
      s.look += COMPANY.danger.every;
      const met = this.danger.look(c, s, ground.map, Object.values(s.hands).map((x) => x.at), step.at.name);
      return !met || met === "seen" || !c.out.length || this.metAtWork(c, s, step, met);
    }
    // (Its clock first, so that outings take their turns in order.)
    if (h.until > c.at) {
      c.at = h.until;
      return true;
    }
    const kit = this.host.kit(id);
    const rng = this.roll(c, s);
    const left = s.end! - h.until;
    const rate = COMPANY.rates[step.do] * paceOf(s, [id]);
    h.plant = h.cast = undefined;
    const out = step.do === "forage" ? this.forage(c, s, step, id, kit, h, left, rng, rate) : step.do === "fish" ? this.fish(c, s, step, id, kit, h, left, rng, rate) : this.chop(c, s, step, id, kit, h, left, rng, rate);
    if (out === "time" || out === "bare") {
      h.done = true;
      if (out === "time") h.until = s.end!;
    } else {
      h.until += out.hours;
      if (out.at) h.at = out.at;
    }
    return true;
  }

  /** The next part of a hunt, or the end of it. They hunt all together. */
  private hunt(c: Outing, s: Shift, step: HuntStep): true {
    const h = (s.hunt ??= { until: s.begin!, at: step.at.at, bagged: {}, bolted: {} });
    s.look ??= s.begin! + COMPANY.danger.every;
    const look = s.look < h.until && s.look < s.end!;
    const next = look ? s.look : h.until;
    if (next > c.at) {
      c.at = next;
      return true;
    }
    const before = c.at;
    if (look) {
      s.look += COMPANY.danger.every;
      const met = this.danger.look(c, s, step.at.map, [h.at], step.at.name, step);
      return !met || met === "seen" || !c.out.length || this.metHunting(c, s, step, met);
    }
    const out = c.at >= s.end! ? "time" : this.danger.hunt(c, s, step, h);
    if (out === "time" && c.at < s.end!) {
      h.until = s.end!;
      return true;
    }
    if (out === "seen" || !c.out.length) return true;
    if (typeof out === "string") return this.huntOver(c, s, step, out);
    h.until = c.at + out.hours;
    if (!out.turnBack) return true;
    c.at = h.until;
    return this.huntOver(c, s, step, "fled", before);
  }

  /** Something has come on them as they hunted, or they on it. */
  private metHunting(c: Outing, s: Shift, step: HuntStep, met: Met): true {
    const h = s.hunt!;
    const before = c.at;
    c.at += met.hours;
    if (h.upon) {
      h.upon = undefined;
      h.until = c.at + (met.turnBack ? 0 : this.danger.bagged(c, s, step, met.killed));
    } else h.until += met.hours;
    return !met.turnBack || this.huntOver(c, s, step, "fled", before);
  }

  private huntOver(c: Outing, s: Shift, step: HuntStep, over: "time" | "bare" | "fled", before = c.at): true {
    const h = s.hunt!;
    const at = step.at.name;
    const kinds = Object.entries(h.bagged).flatMap(([k, n]) => new Array<SheetKey>(n).fill(k as SheetKey));
    if (over === "time") c.at = s.end!;
    const until = over === "fled" ? before : c.at;
    const left = over === "bare" ? ", until there was no more to be had" : over === "fled" ? ", until then" : "";
    if (kinds.length || Object.keys(s.got).length) this.huntLines(c, s, step, until, left);
    else if (over !== "fled") this.write(c, s.begin!, until, `Hunted at ${at}, for nothing`, { bad: true });
    if (h.undressed) this.write(c, until, until, "Some of it was left lying: nobody had both the craft and a knife to dress it", { bad: true });
    return over === "fled" ? this.flee(c, s) : this.done(s);
  }

  private keep(c: Outing, s: Shift, id: string, kit: Hero, skill: "foraging" | "woodcutting", haul: Haul): void {
    for (const [item, n] of haul.goods) this.gathered(c, s, id, item, n);
    this.enter(c, { got: worth(Object.fromEntries(haul.goods)) });
    kit.practise(skill, haul.xp);
  }

  /** Plants (or trees) of a kind within a step's range. */
  private inRange(step: WorkStep, kind: Record<string, unknown>): WorkPlant[] {
    const key = [step.do, step.at.map, ...step.at.at, step.range].join();
    let list = this.near.get(key);
    if (!list) {
      list = this.routes.work(step.at.map)!.plants.filter((p) => kind[p.name] && dist(step.at.at, p.at.x, p.at.y) <= step.range);
      this.near.set(key, list);
    }
    return list;
  }

  /** The plant that is soonest to be gathered from, all its parts weighed by what is wanted. A
   *  patch's last plants are left (COMPANY.leave). */
  private forage(c: Outing, s: Shift, step: WorkStep, id: string, kit: Hero, h: Hand, left: number, rng: () => number, rate: number): Try {
    const level = kit.skill("foraging");
    const t = h.until;
    const hour = hourOf(t);
    const picked = this.people.foraged[step.at.map] ?? {};
    const any = this.inRange(step, PLANTS).filter((p) => PLANTS[p.name].parts.some((q) => (q.min ?? 1) <= level && wanted(q.item, step.only)));
    const there = any.filter((p) => !(picked[p.index] > t));
    if (!any.length || there.length <= Math.floor(any.length * COMPANY.leave)) return "bare";
    let best: WorkPlant | null = null;
    let cost = Infinity;
    for (const p of there) {
      const parts = partsOf(PLANTS[p.name], level, hour);
      const all = parts.reduce((n, q) => n + q.w, 0);
      const good = parts.reduce((n, q) => n + (wanted(q.part.item, step.only) ? q.w : 0), 0);
      if (!good) continue;
      const secs = (walkSecs(dist(h.at, p.at.x, p.at.y)) + gatherSecs(this.host.small(p.name), level) / rate) * (all / good);
      if (secs < cost) [best, cost] = [p, secs];
    }
    // What is wanted only shows at another hour: they look again in a while.
    if (!best) return COMPANY.look < left ? { hours: COMPANY.look } : "time";
    const def = PLANTS[best.name];
    const small = this.host.small(best.name);
    const loads = small ? 1 : plantLoads(def);
    // They walk from plant to plant at their own pace; only the gathering goes at their rate.
    const hours = hoursOf(walkSecs(dist(h.at, best.at.x, best.at.y)) + (gatherSecs(small, level) * loads) / rate);
    if (hours > left) return "time";
    for (let i = 0; i < loads; i++) {
      const got = gather(def, level, hour, rng);
      if (got) this.keep(c, s, id, kit, "foraging", got);
    }
    (this.people.foraged[step.at.map] ??= {})[best.index] = t + hours + regrowHours(def, small, rng);
    h.plant = best.index;
    this.host.picked(step.at.map, best.index, t + hours);
    return { hours, at: [best.at.x, best.at.y] };
  }

  /** The shore a step is fished from: the places to cast from within its range, whatever water they are on, and the
   *  map they are on, which need not be its place's own (they keep to one). Those like what was asked for
   *  settle which map, if there are any. With no shore in range, the nearest there is, and `outside`. Undefined while a
   *  map's work data is on its way, null if there is nowhere. */
  shore(step: WorkStep): { map: string; places: number[]; outside?: true } | null | undefined {
    const { x, y, maps } = this.routes.round(step.at, step.range);
    const all: { map: string; i: number; p: WorkWater; far: number }[] = [];
    let waits = false;
    for (const map of maps) {
      const w = this.routes.work(map);
      const o = this.routes.origin(map);
      if (!w) waits = true;
      else w.fishing.forEach((p, i) => all.push({ map, i, p, far: Math.hypot(p.stand.x + o[0] - x, p.stand.y + o[1] - y) }));
    }
    if (waits) return undefined;
    all.sort((a, b) => a.far - b.far);
    const within = all.filter((q) => q.far <= step.range);
    const first = within.find((q) => castWanted(q.p.spot.haunts, step.only)) ?? all[0];
    if (!first) return null;
    if (!within.length) return { map: first.map, places: [first.i], outside: true };
    return { map: first.map, places: within.filter((q) => q.map === first.map).map((q) => q.i) };
  }

  /** Where they go for a step's work, and wait to begin it: to fish, the place on the shore nearest its middle, one
   *  like what was asked for if there is any. Undefined while that can't be known. */
  ground(step: WorkStep): Spot | undefined {
    const { map, at } = step.at;
    if (step.do !== "fish") return { map, at };
    const shore = this.shore(step);
    if (!shore) return shore === null ? { map, at } : undefined;
    const places = shore.places.map((i) => this.routes.work(shore.map)!.fishing[i]);
    const { stand } = places.find((p) => castWanted(p.spot.haunts, step.only)) ?? places[0];
    return { map: shore.map, at: [stand.x, stand.y] };
  }

  /** A cast where a fish should be soonest on the line, in such water as was asked for while there is any left to
   *  fish, else anywhere along the shore. What is not wanted is put back, but has been
   *  caught for all that. */
  private fish(c: Outing, s: Shift, step: WorkStep, id: string, kit: Hero, h: Hand, left: number, rng: () => number, rate: number): Try {
    const level = kit.skill("fishing");
    const t = h.until;
    const { fished } = this.people;
    const shore = this.shore(step);
    if (!shore) return "bare";
    const o = this.routes.origin(shore.map);
    const others = Object.values(s.hands!).filter((x) => x !== h).map((x) => x.cast);
    const places = this.routes.work(shore.map)!.fishing;
    const usual = ((FISH_WAIT[0] + FISH_WAIT[1]) / 2) * workScale("fishing", level);
    let best = -1;
    let cost = Infinity;
    let like = false;
    for (const i of shore.places) {
      const p = places[i];
      if (others.includes(i) || Math.hypot(p.cast.x - p.stand.x, p.cast.y - p.stand.y) > castReach(level)) continue;
      const fits = castWanted(p.spot.haunts, step.only);
      if (like && !fits) continue;
      const at = { x: p.cast.x + o[0], y: p.cast.y + o[1] };
      if (fished.left(at, t) < 0.5) continue;
      const secs = walkSecs(dist(h.at, p.stand.x, p.stand.y)) + usual * biteScale({ ...p.spot, pressure: fished.pressure(at, t) });
      if (secs < cost || (fits && !like)) [best, cost, like] = [i, secs, fits];
    }
    if (best < 0) return "bare";
    const p = places[best];
    const at = { x: p.cast.x + o[0], y: p.cast.y + o[1] };
    const spot = { ...p.spot, pressure: fished.pressure(at, t) };
    const fish = pickFish(level, rng(), spot, hourOf(t));
    const nibbles = rng() < fish.ways.grab ? 0 : fish.ways.nibble[0] + rng() * (fish.ways.nibble[1] - fish.ways.nibble[0]);
    const hours = hoursOf((walkSecs(dist(h.at, p.stand.x, p.stand.y)) + biteSecs(level, spot, rng) + nibbles) / rate);
    if (hours > left) return "time";
    fished.spend(at, t, rng);
    if (rng() < fishLand(level)) {
      const { id: landed, xp } = landFish(fish, level, spot, rng);
      fished.caught(at, t);
      kit.practise("fishing", xp);
      if (wanted(fish.id, step.only)) {
        this.gathered(c, s, id, landed, 1);
        this.enter(c, { got: ITEMS[landed].value });
      }
    } else kit.practise("fishing", 1);
    h.cast = best;
    return { hours, at: [p.stand.x, p.stand.y] };
  }

  /** A load from the nearest tree that gives what is wanted and has any left today. */
  private chop(c: Outing, s: Shift, step: WorkStep, id: string, kit: Hero, h: Hand, left: number, rng: () => number, rate: number): Try {
    const level = kit.skill("woodcutting");
    const cut = (s.cut[step.at.map] ??= {});
    let best: WorkPlant | null = null;
    let far = Infinity;
    for (const p of this.inRange(step, WOOD)) {
      const d = dist(h.at, p.at.x, p.at.y);
      if (d < far && this.yields(p.name, step.only) && (cut[p.index] ?? 0) < TREE_LOADS) [best, far] = [p, d];
    }
    if (!best) return "bare";
    const hours = hoursOf((walkSecs(far) + chopSecs(level)) / rate);
    if (hours > left) return "time";
    h.plant = best.index;
    cut[best.index] = (cut[best.index] ?? 0) + 1;
    this.keep(c, s, id, kit, "woodcutting", cutWood(best.name, level, rng));
    return { hours, at: [best.at.x, best.at.y] };
  }

  /** How many plants that give what is wanted, trees or places to fish a step has in its range;
   *  undefined while its map's work data is on its way. */
  sites(step: WorkStep): number | undefined {
    if (step.do === "fish") {
      const shore = this.shore(step);
      return shore && !shore.outside ? shore.places.filter((i) => castWanted(this.routes.work(shore.map)!.fishing[i].spot.haunts, step.only)).length : shore === undefined ? undefined : 0;
    }
    const w = this.routes.work(step.at.map);
    if (!w) return undefined;
    if (step.do === "hunt") return this.danger.quarries(step).reduce((n, b) => n + b.groups.filter((g) => hunted(g.kind as SheetKey, step.only)).reduce((k, g) => k + g.count, 0), 0);
    if (step.do === "chop") return this.inRange(step, WOOD).filter((p) => this.yields(p.name, step.only)).length;
    return this.inRange(step, PLANTS).filter((p) => PLANTS[p.name].parts.some((q) => wanted(q.item, step.only))).length;
  }

  /** Somewhere to start from with a kind of work, near a building's door: where there is most of it
   *  for the walk, and the fewest to fall foul of. The door itself, until its map's work data is here. */
  goodSpot(work: WorkKind, building: string): Spot {
    const door = this.routes.door(building);
    const w = this.routes.work(door.map);
    if (!w) return door;
    if (work === "hunt") return this.danger.goodHunt(door);
    const sites = (work === "fish" ? w.fishing.map((p) => p.stand) : w.plants.filter((p) => (work === "forage" ? PLANTS : WOOD)[p.name]).map((p) => p.at));
    let best = door;
    let most = 0;
    for (const s of sites) {
      const n = sites.filter((q) => Math.hypot(q.x - s.x, q.y - s.y) <= COMPANY.range.usual).length;
      const worth = n / (60 + dist(door.at, s.x, s.y)) / (1 + 2 * this.danger.perils({ map: door.map, at: [s.x, s.y] }, COMPANY.range.usual));
      if (worth > most) [best, most] = [{ map: door.map, at: [Math.round(s.x), Math.round(s.y)] }, worth];
    }
    return best;
  }

  /** Whether a tree gives any of what is wanted. */
  private yields(name: string, only?: string[]): boolean {
    return wanted("firewood", only) || (WOOD[name].timber && wanted("sound_timber", only)) || (!!WOOD[name].yew && wanted("yew_stave", only));
  }

  // ------------------------------------------------------------ what they are at

  /** What someone is doing at a clock, for the desk, and the clock that is until. */
  statusOf(id: string, clock: number): { text: string; until?: number } {
    const { company } = this;
    const c = company.outWith(id);
    if (c) return this.status(c, clock);
    const e = company.employees[id];
    const others = company.awaits(e);
    if (others) return { text: `At home, until ${names(others.out)} ${others.out.length > 1 ? "are" : "is"} back` };
    const next = this.morning(e);
    return next ? { text: "At home, setting out", until: next.at } : { text: "At home" };
  }

  /** The same for an outing. */
  status(c: Outing, clock: number): { text: string; until?: number } {
    const s = c.shift;
    if (c.fight) return { text: `${c.fight.run ? "Running from" : "Fighting"} ${beastsText(c.fight.beasts.map((b) => b.kind))}` };
    if (!s) return { text: `Resting at ${c.rest ?? "a house of yours"}, setting out`, until: this.next(c).at };
    const step: Step = s.steps[s.step] ?? { do: "rest", at: HOME };
    if (s.leave === undefined && clock < c.at) return { text: "Waiting", until: c.at };
    if (s.leave !== undefined && clock < s.leave) return { text: "Waiting to set off", until: s.leave };
    if (s.arrive !== undefined && clock < s.arrive) return { text: `On the way to ${this.placeName(step, c)}`, until: s.arrive };
    if (isWork(step)) return s.begin !== undefined && clock < s.begin ? { text: `Waiting at ${step.at.name}`, until: s.begin } : { text: `${DOING[step.do]} at ${step.at.name}`, until: s.end };
    if (isPot(step) && s.begin !== undefined) return clock < s.begin ? { text: "Waiting to begin at the pot", until: s.begin } : { text: `${DOING[step.do]} at ${this.placeName(step, c)}`, until: Math.max(s.end!, c.at) };
    if (isDeal(step) && s.begin !== undefined) return clock < s.begin ? { text: `Waiting for ${this.placeName(step, c)}`, until: s.begin } : { text: `Trading with ${this.placeName(step, c)}`, until: s.end };
    return { text: step.do === "wait" ? "Waiting" : "Between one thing and the next", until: step.do === "wait" ? s.end : undefined };
  }
}

/** "Ann", "Ann and Bob", "Ann, Bob and Cuthbert". */
export const names = (ids: string[]) => ids.map((id) => personOf(id).name).join(", ").replace(/, ([^,]*)$/, " and $1");

/** An inn, as it is said. */
export const innName = (inn: string): string => (PEOPLE[INNS[inn].keeper].shop?.name ?? "the inn").replace(/^The /, "the ");
