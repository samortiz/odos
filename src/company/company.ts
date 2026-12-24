// The player's company: the buildings they own (BUILDINGS in data/company.ts), what is kept in
// them, and who works there (staff.ts has the rules for people). Docs: docs/company.md; ideas not built: docs/design/odos_todo.md.
//
// Every chest in a building of the player's opens the same store, which holds any number of
// things. No item has a condition of its own, so a store is only a count of each. The book shows
// it as squares (`squares`): a copy, read back into the count after each change (`keep`).

import { type Pages, packPages, unpackPages } from "./pack";
import { BUILDINGS } from "../data/company";
import type { Pt } from "../mapdata";
import type { SheetKey } from "../defs";
import { ITEMS, type Stack } from "../rpg";
import type { Notice } from "./notices";
import { type Alert, type Book, type Sums, enter, heard, news, tell } from "./report";
import { type Plan, type Spot, type Step, dayBegins } from "./schedule";

/** A building that can be bought. */
export interface BuildingDef {
  /** As it is said in a line ("the Old Weighhouse"). */
  name: string;
  /** The town it is in (data/towns.ts), if it is in one. */
  town?: string;
  /** The outdoor map it stands in. Its place there has this entry's id. */
  map: string;
  /** Its rooms' maps, the one its front door opens into first. */
  rooms: string[];
  /** The world flag its door needs, set when it is bought. */
  flag: string;
  /** Who sells it (a person id). */
  seller: string;
  /** Copper. */
  price: number;
  /** How many employees it sleeps as it is bought: its beds `bunk_1` and on. */
  bunks: number;
  /** How many more beds there is room for: as it is, and in all once it has been made larger. */
  beds: { now: number; larger: number };
  /** Copper to make it larger (works.ts). */
  larger: number;
  /** Where those people spend the day with no work to go to (days.ts), as "<map>/<spot>": a seat
   *  each (for every bed it could have, in order), and places they take in turn to stand in the rooms and to walk to outside. */
  seats: string[];
  stands: string[];
  walks: string[];
}

/** The player's own bed in each building (a place id), and the desk the company is run from. */
export const OWNER_BED = "owner_bed";
export const DESK = "company_desk";
/** An employee's bed: "bunk_1". */
export const isBunk = (place: string) => /^bunk_\d+$/.test(place);

/** Squares in a row of an open store (panel.css, .chest .grid), and the fewest it shows. */
const ROW = 9;
const LEAST = 81;

/** A building the player owns. */
export interface Owned {
  /** The clock when it was bought. */
  bought: number;
  /** What its store holds, by item. */
  goods: Record<string, number>;
  /** Copper in its till. */
  coins: number;
  /** Work paid for and not done yet, by what it is, and the clock it is done at (works.ts). */
  works?: { what: string; done: number }[];
  /** Its rooms have been made larger; and beds put in since it was bought. */
  larger?: true;
  beds?: number;
  /** Things brought to be set up, which are when the player next comes in; and rooms that have changed since they
   *  were last in them. */
  brought?: string[];
  changed?: string[];
}

/** Someone who works for the player, as saved. What they can do, and what they have on them, is
 *  their kit (People.kits). */
export interface Employee {
  id: string;
  /** Where they live, and whose till and store are theirs. */
  building: string;
  /** Their bed there: `bunk_1` is 1. */
  bunk: number;
  /** Copper a day, and the death-fee, as agreed. */
  wage: number;
  wergild: number;
  owed: number;
  /** The clock they were taken on at, and the one their wages are reckoned up to. */
  since: number;
  paid: number;
  /** The day (by number) they did not turn up, and so are not paid for. */
  absent?: number;
  /** How often they have been out, and what has gone wrong with them. */
  record?: { out: number; late?: number; slack?: number; absent?: number; ran?: number };
  /** What they have asked to be paid, and the clock they last asked at. */
  wants?: number;
  asked?: number;
  /** They have said they may leave, at this clock; and mean to go as soon as they are home. */
  warned?: number;
  leaving?: true;
  /** Left hurt: their HP, and the clock it was that (Staff.health). */
  hurt?: { hp: number; at: number };
  /** The schedule they keep, and the day number (from 0) its first day was, or is to be. */
  plan?: string;
  planFrom: number;
  /** They go out by themselves, whoever else keeps the same schedule. */
  alone?: true;
  /** What they do about foes (ORDERS in danger.ts, until the player says). */
  orders?: Orders;
  /** At home: the clock they are worked out to, the last day number they set out on (or should have), and the clock
   *  they last came home. */
  at: number;
  day: number;
  back?: number;
}

/** What someone does when they meet foes: fights to the end; fights, unless they would likely lose
 *  someone, and breaks off when it goes badly; or runs. Then, and whenever they have run, they go to
 *  `fallBack` (a building's id, or HOME) and that is the end of their day. */
export type Meet = "fight" | "unless_outmatched" | "run";
export interface Orders {
  meet: Meet;
  fallBack: string;
}

/** Goods by item. */
export type Goods = Record<string, number>;

/** Those who set out from a building together, from then until they are home again: one person, or all who keep the
 *  same schedule and go with others (Company.mates). With one pack and one purse. What they do is worked out from the
 *  clock (ledger.ts). */
export interface Outing {
  /** Whoever set out (outingId). */
  id: string;
  building: string;
  /** Who is out with it still. */
  out: string[];
  /** The schedule it keeps, as Employee.plan and planFrom; none: it is on its way home. */
  plan?: string;
  planFrom: number;
  /** The clock it is worked out to, and the last day number it set out on. */
  at: number;
  day: number;
  where: Spot;
  /** What they carry between them, and how much of it they picked up themselves on the way out. */
  pack: Goods;
  supplies: Goods;
  purse: number;
  /** The day's work under way (none while they rest). */
  shift?: Shift;
  /** Where they are spending the night away from home, as it is said. */
  rest?: string;
  /** They are sleeping there in the open, and mend the slower for it. */
  open?: true;
  /** The clock they last went to rest. */
  back?: number;
  /** A fight of theirs that is being fought for real, where the player could see it: their day stands
   *  still until it is over (live.ts). */
  fight?: Fight;
}

/** An outing's id, by who set out; and they by it. */
export const outingId = (ids: string[]): string => ids.join("+");
export const outingWho = (id: string): string[] => id.split("+");

/** An outing's meeting with some creatures, as it goes. */
export interface Fight {
  /** The clock it began, the map and place, and where that is, as it is said. */
  since: number;
  map: string;
  at: Pt;
  where: string;
  /** The creatures, by kind and spawn slot (none for one that came of no spawn). */
  beasts: { kind: SheetKey; slot?: string }[];
  /** They run from it: told to, or outmatched. */
  run?: "told" | "outmatched" | "nerve";
  /** Those who run though others do not: told to, thinking themselves outmatched, or having lost their nerve. */
  shy?: string[];
  /** Others of the company's who were near and came to help (by name); or whom these came to help. */
  helpers?: string;
  aids?: string;
  /** HP they came to it with. */
  hp: Record<string, number>;
  /** So far: the hours it has gone on, the kinds they have killed, whether someone else killed any, who of them has
   *  died (by name), and what is to be said of it after. */
  hours: number;
  killed: SheetKey[];
  helped?: true;
  dead: string[];
  told: string[];
}

/** An outing's day under way. */
export interface Shift {
  day: number;
  /** The day's steps as they were in the morning: a schedule changed meanwhile waits for the next. */
  steps: Step[];
  step: number;
  /** The step's place has been settled on and set out for: the clocks they
   *  leave and arrive, and that it begins and is over by. */
  leave?: number;
  arrive?: number;
  begin?: number;
  end?: number;
  /** On the way there: from where to where, the hours it takes with nothing in the way, and how many of
   *  the creatures whose ground it passes (Danger.along) are behind them. */
  walk?: { from: Spot; to: Spot; hours: number; passed: number };
  /** The clock they next look about them for foes, at work. */
  look?: number;
  /** Creatures they have had enough of today (Danger's bands). */
  shunned?: string[];
  /** Until this hour a fight that has been worked out takes up their time: nothing else sets on them. */
  busy?: number;
  /** Those whose heart is not in it today; and they have all slept too little (character.ts). */
  slack?: string[];
  tired?: true;
  /** They have had enough of the day, and are making for safety. */
  off?: true;
  /** A hunt under way: the clock its next part is over, where they are, the creatures they are
   *  after, how many of each kind they have had, when those that ran will have settled, and
   *  whether some had to be left for want of somebody to dress them. */
  hunt?: { until: number; at: Pt; after?: string; bagged: Record<string, number>; bolted: Record<string, number>; undressed?: true;
    /** They have come up with some and are fighting them; or are cutting up what they killed. */
    upon?: true; dressing?: true };
  /** At work: each one who can do it, until when they are busy, where, at what (a place to fish, or a
   *  plant or tree, by number), and whether they are done. */
  hands?: Record<string, { until: number; at: Pt; cast?: number; plant?: number; done?: true }>;
  /** What this step's work has given, and of it what each one gathered (foraging, fishing, cutting wood), by id. */
  got: Goods;
  each?: Record<string, Goods>;
  /** At the pot: how many of each thing are made, and the recipes there is nothing left to make of. */
  pots?: { made: Record<string, number>; out: string[] };
  /** Loads cut from trees today, by map and the tree's prop number. */
  cut: Record<string, Record<number, number>>;
  /** How many times chance has had a say today. */
  rolls: number;
  /** The same for what they run into, so that a fight does not change what the rest of the day brings. */
  risks?: number;
}

/** What some who were out together did on a day: a line for each thing, with the clocks it was from and to. */
export interface Report {
  /** Who set out (outingId), and their names. */
  outing: string;
  name: string;
  day: number;
  lines: ReportLine[];
}
export interface ReportLine {
  from: number;
  to: number;
  text: string;
  /** Who did it, by name, where that is not all who set out (Report.name). */
  who?: string;
  goods?: Goods;
  /** Something went wrong. */
  bad?: true;
  /** What they had got was only put away: not worth keeping for long (foldBooks). Only in reports from before
   *  routine lines were left out. */
  stowed?: true;
}

/** What a line is written with besides its times and text: `by`, who did it, if not all who are out. */
export type LineMore = Partial<ReportLine> & { by?: string[] };

export interface CompanyData {
  buildings: Record<string, Owned>;
  employees: Record<string, Employee>;
  topUp: boolean;
  outings?: Record<string, Outing>;
  plans?: Record<string, Plan>;
  /** As saves had them before `pages`. */
  reports?: Report[];
  notices?: Notice[];
  made?: number;
  alerts?: Alert[];
  told?: number;
  heard?: number;
  newsAt?: number;
  /** The reports and the books (pack.ts). */
  pages?: Pages;
  totals?: Record<string, Sums>;
}

export class Company {
  buildings: Record<string, Owned> = {};
  employees: Record<string, Employee> = {};
  /** Wages a till is short of come from the other tills, and then from the purse. */
  topUp = false;
  /** Those who are out, or away for the night. */
  outings: Record<string, Outing> = {};
  plans: Record<string, Plan> = {};
  /** What people did, oldest first (COMPANY.reports days of it). */
  reports: Report[] = [];
  /** Those posted at the inns (notices.ts). */
  notices: Notice[] = [];
  /** What has happened that the player should know of (report.ts); how many there have ever been, the last the player
   *  has had news of, and the clock of that. */
  alerts: Alert[] = [];
  told = 0;
  heard = 0;
  newsAt = 0;
  /** Money and goods, by day and outing, and by building for what is older. */
  books: Book[] = [];
  totals: Record<string, Sums> = {};
  /** How many schedules there have ever been: for their ids. */
  private made = 0;
  /** Goes up as schedules are changed and given out (not saved): the ledger looks up the new ways. */
  revision = 0;

  /** As saved. A building whose door is already open (its flag is in `world`) is the player's,
   *  whatever else was kept: the cottage could be bought before there was a company. */
  static from(saved: CompanyData | null | undefined, world: string[], clock: number): Company {
    const c = new Company();
    for (const [id, b] of Object.entries(BUILDINGS)) {
      const had = saved?.buildings[id];
      if (had) c.buildings[id] = had;
      else if (world.includes(b.flag)) c.buy(id, clock);
    }
    for (const [id, e] of Object.entries(saved?.employees ?? {})) if (c.owns(e.building)) c.employees[id] = e;
    c.topUp = saved?.topUp ?? false;
    c.outings = saved?.outings ?? {};
    for (const id of Object.values(c.outings).flatMap((w) => w.out)) if (!c.employees[id]) c.leaveOuting(id);
    c.plans = saved?.plans ?? {};
    const pages = saved?.pages && unpackPages(saved.pages);
    c.reports = pages?.reports ?? saved?.reports ?? [];
    c.notices = saved?.notices ?? [];
    c.made = saved?.made ?? 0;
    c.alerts = saved?.alerts ?? [];
    c.told = saved?.told ?? 0;
    c.heard = saved?.heard ?? 0;
    c.newsAt = saved?.newsAt ?? clock;
    c.books = pages?.books ?? [];
    c.totals = saved?.totals ?? {};
    return c;
  }

  toJSON(): CompanyData {
    return { buildings: this.buildings, employees: this.employees, topUp: this.topUp, outings: this.outings, plans: this.plans, pages: packPages(this.reports, this.books), notices: this.notices, made: this.made,
      alerts: this.alerts, told: this.told, heard: this.heard, newsAt: this.newsAt, totals: this.totals };
  }

  owns(id: string): boolean {
    return !!this.buildings[id];
  }

  /** Makes a building the player's. (Its price is taken, and its flag set, by the conversation.) */
  buy(id: string, clock: number): void {
    this.buildings[id] ??= { bought: clock, goods: {}, coins: 0 };
  }

  /** The player's building that a room is in, if it is in one of theirs. */
  at(room: string): string | null {
    return Object.keys(this.buildings).find((id) => BUILDINGS[id].rooms.includes(room)) ?? null;
  }

  /** Those who work from a building, or everyone. */
  staff(building?: string): Employee[] {
    return Object.values(this.employees).filter((e) => !building || e.building === building);
  }

  /** How many people a building of the player's sleeps, with the beds put in since. */
  bunks(building: string): number {
    return BUILDINGS[building].bunks + (this.buildings[building]?.beds ?? 0);
  }

  /** The first free bunk in a building of the player's (1 is `bunk_1`); 0 if there is none. */
  bunk(building: string): number {
    if (!this.owns(building)) return 0;
    const taken = new Set(this.staff(building).map((e) => e.bunk));
    for (let n = 1; n <= this.bunks(building); n++) if (!taken.has(n)) return n;
    return 0;
  }

  // ------------------------------------------------------------ what the player is told

  /** Something has happened that the player should know of. */
  tell(clock: number, a: Omit<Alert, "id" | "at">): void {
    tell(this, clock, a);
  }

  /** The evening's line, if there is one to be said. */
  news(clock: number): { text: string; good: boolean } | null {
    return news(this, clock);
  }

  /** The player has been to a desk. */
  seen(): void {
    heard(this);
  }

  /** Puts down money and goods in the books. */
  enter(day: number, of: { building: string; outing?: string; name?: string }, sums: Partial<Sums>): void {
    enter(this, day, of, sums);
  }

  // ------------------------------------------------------------ schedules, and who is out

  private newId(kind: string): string {
    return `${kind}_${++this.made}`;
  }

  /** Those someone is out with, if they are out. */
  outWith(id: string): Outing | undefined {
    return Object.values(this.outings).find((c) => c.out.includes(id));
  }

  /** The others someone goes out with: those of their building who keep the same schedule, if both are to go with
   *  others. */
  mates(e: Employee): Employee[] {
    return !e.plan || e.alone ? [] : this.staff(e.building).filter((m) => m !== e && m.plan === e.plan && !m.alone);
  }

  /** Those someone at home waits for: mates who are away without them. */
  awaits(e: Employee): Outing | undefined {
    const mates = this.mates(e).map((m) => m.id);
    return mates.length ? Object.values(this.outings).find((c) => c.plan === e.plan && c.out.some((id) => mates.includes(id))) : undefined;
  }

  /** Takes up to so many of a thing out of an outing's pack: what they have come by first, then what they set out
   *  with. Returns how many there were. */
  unpack(c: Outing, item: string, qty: number): number {
    const n = Math.min(qty, c.pack[item] ?? 0);
    if (n <= 0) return 0;
    if (!(c.pack[item] -= n)) delete c.pack[item];
    if (c.supplies[item] > (c.pack[item] ?? 0)) c.supplies[item] = c.pack[item] ?? 0;
    if (!c.supplies[item]) delete c.supplies[item];
    return n;
  }

  private emptyPack(c: Outing): Goods {
    const { pack } = c;
    for (const [item, n] of Object.entries(pack)) this.put(c.building, item, n);
    this.till(c.building, c.purse);
    c.pack = {};
    c.supplies = {};
    c.purse = 0;
    return pack;
  }

  /** An outing is home: what they still carried goes in the store, and their money in the till. Returns the goods. */
  comeHome(c: Outing): Goods {
    const goods = this.emptyPack(c);
    const { out } = c;
    this.over(c);
    for (const id of out) {
      const e = this.employees[id];
      e.back = c.at;
      // A schedule given them while they were away begins now.
      if (e.plan !== c.plan) this.begin(e, c.day + 1);
    }
    return goods;
  }

  /** An outing is no more. Whoever was in it, or waited at home for it, is at home at its clock, with its days behind them. */
  private over(c: Outing): void {
    delete this.outings[c.id];
    for (const e of this.staff(c.building)) {
      if (!c.out.includes(e.id) && (this.outWith(e.id) || e.plan !== c.plan || e.alone)) continue;
      e.at = Math.max(e.at, c.at);
      e.day = Math.max(e.day, c.day);
    }
  }

  /** Takes someone off whatever they were out at. The last of an outing sees what it carried home. */
  leaveOuting(id: string): void {
    const c = this.outWith(id);
    if (!c) return;
    c.out = c.out.filter((m) => m !== id);
    if (c.shift?.hands) delete c.shift.hands[id];
    if (c.out.length) return;
    this.emptyPack(c);
    c.shift = undefined;
    c.fight = undefined;
    this.over(c);
  }

  addPlan(days: Step[][], name?: string): Plan {
    const id = this.newId("plan");
    let n = 1;
    while (Object.values(this.plans).some((p) => p.name === `Schedule ${n}`)) n++;
    return (this.plans[id] = { id, name: name ?? `Schedule ${n}`, days });
  }

  /** Does away with a schedule. Those who kept it finish their day and come home. */
  dropPlan(id: string): void {
    delete this.plans[id];
    for (const e of this.staff()) if (e.plan === id) e.plan = undefined;
  }

  /** Gives someone a schedule, or none. Its first day is today, if they are at home and it has not begun yet, and
   *  otherwise tomorrow, or the day after they are home; but someone who goes with others keeps step with them. */
  setPlan(id: string, plan: string | undefined, clock: number): void {
    const e = this.employees[id];
    const p = plan ? this.plans[plan] : undefined;
    const old = e.plan;
    const today = Math.floor(clock / 24);
    e.plan = p?.id;
    this.begin(e, p && !this.outWith(id) && e.day < today && clock - today * 24 < dayBegins(p.days[0]) ? today : today + 1);
    this.regroup([old, e.plan], e.building, clock);
  }

  /** Whether someone goes out with others who keep the same schedule, or by themselves. */
  setAlone(id: string, alone: boolean, clock: number): void {
    const e = this.employees[id];
    if (alone) e.alone = true;
    else {
      delete e.alone;
      this.begin(e, e.planFrom);
    }
    this.regroup([e.plan], e.building, clock);
  }

  /** Someone's schedule begins on a day, or is as far along as that of those they go with. */
  private begin(e: Employee, day: number): void {
    e.planFrom = this.mates(e)[0]?.planFrom ?? day;
  }

  /** Who goes out with whom has changed, among those who keep some schedules. */
  private regroup(plans: (string | undefined)[], building: string, clock: number): void {
    this.revision++;
    for (const e of this.staff(building)) if (e.plan && plans.includes(e.plan)) this.fromNow(e, clock);
  }

  /** A schedule has been changed: whoever keeps it goes by it from their next morning. */
  planChanged(plan: string, clock: number): void {
    this.revision++;
    for (const e of this.staff()) if (e.plan === plan) this.fromNow(e, clock);
  }

  /** Nothing is made up for that someone at home would have done by now, had they had the schedule or the
   *  company they have from now on: if their day would have begun already, the next is their first. */
  private fromNow(e: Employee, clock: number): void {
    if (this.outWith(e.id)) return;
    e.at = Math.max(e.at, clock);
    const today = Math.floor(clock / 24);
    const days = e.plan ? this.plans[e.plan]?.days : undefined;
    if (!days || today < e.planFrom) return;
    if (clock - today * 24 >= dayBegins(days[(today - e.planFrom) % days.length])) e.day = Math.max(e.day, today);
  }

  /** Puts things in a building's store. */
  put(id: string, item: string, qty: number): void {
    const { goods } = this.buildings[id];
    if (qty > 0 && ITEMS[item]) goods[item] = (goods[item] ?? 0) + qty;
  }

  /** Takes up to so many of a thing out of a building's store. Returns how many there were. */
  take(id: string, item: string, qty: number): number {
    const { goods } = this.buildings[id];
    const n = Math.min(qty, goods[item] ?? 0);
    if (n <= 0) return 0;
    if (!(goods[item] -= n)) delete goods[item];
    return n;
  }

  /** What is in the stores of some buildings together, by item. Things the
   *  game no longer has are left out. */
  goods(ids: string[]): Record<string, number> {
    const all: Record<string, number> = {};
    for (const id of ids) for (const [item, n] of Object.entries(this.buildings[id].goods)) if (ITEMS[item]) all[item] = (all[item] ?? 0) + n;
    return all;
  }

  /** Puts copper in a building's till, or takes it out (less than 0). Returns what moved, which
   *  is never more than the till held. */
  till(id: string, copper: number): number {
    const b = this.buildings[id];
    const n = Math.max(copper, -b.coins);
    b.coins += n;
    return n;
  }

  /** A building's store as squares, like things together, with room for more at the end. A thing
   *  that does not stack takes a square each. */
  squares(id: string): (Stack | null)[] {
    const out: (Stack | null)[] = [];
    const order = (i: string) => `${ITEMS[i].slot ?? (ITEMS[i].ammo ? "ammo" : `~${ITEMS[i].icon}`)}|${ITEMS[i].name}`;
    const items = Object.keys(this.buildings[id].goods).filter((i) => ITEMS[i]);
    for (const item of items.sort((a, b) => order(a).localeCompare(order(b)))) {
      const n = this.buildings[id].goods[item];
      if (ITEMS[item].stacks) out.push({ id: item, qty: n });
      else for (let k = 0; k < n; k++) out.push({ id: item, qty: 1 });
    }
    return pad(out);
  }

  /** Keeps a store as its squares now have it, and sees that they still have room for more. */
  keep(id: string, squares: (Stack | null)[]): void {
    const goods: Record<string, number> = {};
    for (const st of squares) if (st) goods[st.id] = (goods[st.id] ?? 0) + st.qty;
    this.buildings[id].goods = goods;
    pad(squares);
  }
}

/** Adds empty squares: to the end of a row, with a whole row free after the last thing. */
function pad(squares: (Stack | null)[]): (Stack | null)[] {
  const used = squares.reduce((n, st, i) => (st ? i + 1 : n), 0);
  const want = Math.max(LEAST, (Math.ceil(used / ROW) + 1) * ROW);
  while (squares.length < want) squares.push(null);
  return squares;
}
