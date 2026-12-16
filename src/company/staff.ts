// The people who work for the player's company: taking them on, their pay, what they are issued,
// and their leaving. Docs: docs/company.md, The people.
//
// Anyone who hires out by the day can be taken on in conversation (the `employ` effect), as long as
// a building of the player's has a free bunk. They are in the company or the party, never both.
//
// They come in what is their own (Hero.fixed), which costs the player nothing and stays theirs. Anything
// else they wear, and all they carry, comes from their building's store (fitting.ts), and goes back to
// it when they leave; or from the player's own bag, face to face (Party.fitting).
//
// Everyone is paid at COMPANY.payHour each day, from their building's till, then, if the player has
// ticked that box (Company.topUp), from the other tills and the purse. Unpaid, it goes as in the
// party: they mind it more each day, and with LEAVE_LATE days' wages late they leave. As they
// are not at the player's side to ask, a line on screen says so (alert), and the desk does.
//
// Pure rules, worked out from the clock, which may jump (a night's sleep). The game (game.ts) puts
// them in the maps by the day they are given (days.ts).

import { BUILDINGS, COMPANY } from "../data/company";
import { Fitting, strip } from "../fitting";
import { rates, workerDef } from "../hiring";
import { type CompanionDef, LEAVE_AT, LEAVE_LATE } from "../party";
import { personOf } from "../people";
import { Hero, ITEMS, type Note, coinText } from "../rpg";
import type { People, TalkStaff } from "../talk";
import type { Pt } from "../mapdata";
import type { Company, Outing, Employee, Goods } from "./company";
import { type Slip, seed, steadiness } from "./character";
import { mulberry32 } from "../map";
import { answered } from "./notices";

/** What the company's people need from the game. */
export interface StaffHost {
  hero: Hero;
  people: People;
  /** Someone's kit, made the first time it is needed (Party.kit). */
  kit(id: string): Hero;
  note(n: Note): void;
  /** Someone's gear changed: draw them in it. */
  changed(id: string): void;
  /** Takes someone out of the party, to work here instead. */
  fromParty(id: string): void;
  /** Their day is another one now: they set off to keep it. */
  sent(id: string): void;
  /** Someone left a building (by its outdoor map), for wherever they came from. */
  left(id: string, from: string): void;
  /** What those out together are doing now, as the ledger says it; and it is told to come home. */
  doing(c: Outing): string;
  recall(c: Outing): void;
}

/** "Ann", "Ann and Bob", "Ann, Bob and Cuthbert". */
const names = (ids: string[]) => ids.map((id) => personOf(id).name).join(", ").replace(/, ([^,]*)$/, " and $1");

/** The first time wages are due after a clock. */
function nextPay(after: number): number {
  const at = Math.floor(after / 24) * 24 + COMPANY.payHour;
  return at > after ? at : at + 24;
}

/** What can be issued: what is worn or held, and what is carried to work with (tools, arrows,
 *  potions and cures). */
export function issuable(id: string): boolean {
  const d = ITEMS[id];
  return !!d && !!(d.slot || d.tool || d.ammo || d.draught || d.cures || (d.instant && d.heal));
}

export class Staff implements TalkStaff {
  /** The clock of what is being reckoned, for the books. */
  private at = 0;

  constructor(private readonly host: StaffHost) {}

  private get people(): People {
    return this.host.people;
  }

  private get company(): Company {
    return this.people.company;
  }

  employee(id: string): Employee | undefined {
    return this.company.employees[id];
  }

  has(id: string): boolean {
    return !!this.employee(id);
  }

  /** Room for one more: in this building, or in any. */
  room(building?: string): boolean {
    return building ? this.company.bunk(building) > 0 : Object.keys(BUILDINGS).some((b) => this.company.bunk(b) > 0);
  }

  /** What they are paid, as agreed; what anyone else would ask to work here, and their death-fee. */
  terms(id: string): { wage: number; wergild: number } {
    return this.employee(id) ?? rates(id, workerDef(personOf(id), true)!, this.host.kit(id), true);
  }

  owed(id: string): number {
    return this.employee(id)?.owed ?? 0;
  }

  /** Days' wages late, after the one last due. */
  late(id: string): number {
    const e = this.employee(id);
    return e?.owed ? Math.max(0, Math.ceil(e.owed / e.wage) - 1) : 0;
  }

  opinion(id: string): number {
    return this.people.memory(id, personOf(id)).opinion;
  }

  // ------------------------------------------------------------ hurts

  /** Someone's HP at a clock. Those left hurt mend as they rest, in a bed or in the open, and not
   *  while they are out at work. */
  health(id: string, clock = this.people.clock): { hp: number; max: number } {
    const max = this.host.kit(id).maxHp;
    const hurt = this.employee(id)?.hurt;
    if (!hurt) return { hp: max, max };
    const outing = this.company.outWith(id);
    const { bed, camp } = COMPANY.danger.mend;
    const rate = outing?.shift ? 0 : outing?.open ? camp : bed;
    return { hp: Math.min(max, Math.round(hurt.hp + rate * max * Math.max(0, clock - hurt.at))), max };
  }

  /** Someone's HP is this at a clock. */
  wound(id: string, hp: number, clock: number): void {
    const e = this.employee(id);
    if (!e) return;
    if (hp >= this.host.kit(id).maxHp) delete e.hurt;
    else e.hurt = { hp, at: clock };
  }

  /** Somebody's rest begins or is over: what they have mended until now is theirs. */
  mended(id: string, clock: number): void {
    if (this.employee(id)?.hurt) this.wound(id, this.health(id, clock).hp, clock);
  }

  /** Someone saw another die who was out with them. */
  mourn(id: string): void {
    this.sway(id, -COMPANY.danger.mourning);
  }

  // ------------------------------------------------------------ how far they are to be counted on

  /** From 0 to 1 (character.ts). */
  steady(id: string): number {
    return steadiness(this.people, id, this.opinion(id));
  }

  /** Someone goes out to work for the day. */
  out(id: string): void {
    const e = this.employee(id);
    if (e) (e.record ??= { out: 0 }).out++;
  }

  /** Something went wrong with someone, on a day. */
  slipped(id: string, how: Slip | "ran", day?: number): void {
    const e = this.employee(id);
    if (!e) return;
    const r = (e.record ??= { out: 0 });
    r[how] = (r[how] ?? 0) + 1;
    if (how === "absent") e.absent = day;
  }

  /** Someone thinks the less of the player for something. */
  minds(id: string, by: number): void {
    if (this.has(id)) this.sway(id, -by);
  }

  private sway(id: string, by: number): void {
    this.people.sway(this.people.memory(id, personOf(id)), by);
  }

  // ------------------------------------------------------------ coming and going

  /** Takes someone on, to live and work at a building: from an inn, or out of the party. */
  hire(id: string, building: string): void {
    const bunk = this.company.bunk(building);
    if (this.has(id) || !bunk || !workerDef(personOf(id), true)?.paid) return;
    answered(this.people, id);
    this.host.fromParty(id);
    const { wage, wergild } = this.terms(id);
    const clock = this.people.clock;
    this.company.employees[id] = { id, building, bunk, wage, wergild, owed: 0, since: clock, paid: clock, planFrom: 0, at: clock, day: Math.floor(clock / 24) - 1 };
    this.host.note({ text: `${personOf(id).name} works for you`, color: "#a9c77a", big: true });
    this.host.sent(id);
    this.people.save();
  }

  /** Takes someone off the books: let go, fed up, dead, or off on the road with the player. What
   *  they had of the player's goes back to the store. What they are
   *  owed is remembered, as by a companion (Memory.debt), except by the dead. */
  release(id: string, why: "dismissed" | "unhappy" | "party" | "dead" | "lost"): void {
    const e = this.employee(id);
    if (!e) return;
    const { kit } = this.who(id);
    this.company.leaveOuting(id);
    // (What the lost had on them lies where they do.)
    if (why !== "lost") for (const s of strip(kit)) this.company.put(e.building, s.id, s.qty);
    delete this.company.employees[id];
    this.host.changed(id);
    const mem = this.people.memory(id, personOf(id));
    const flag = (f: string) => !mem.flags.includes(f) && mem.flags.push(f);
    flag("worked");
    if (e.owed > 0 && why !== "dead" && why !== "lost") {
      mem.debt = e.owed;
      flag("unpaid");
    }
    if (why === "unhappy") flag("left_unhappy");
    if (why === "unhappy" || why === "dismissed") this.host.left(id, BUILDINGS[e.building].map);
    this.people.save();
  }

  abroad(id: string): { have: string; errand: string; pack: string } | null {
    const c = this.company.outWith(id);
    if (!c) return null;
    const doing = this.host.doing(c);
    const pack = Object.entries(c.pack).map(([item, n]) => `${n} ${ITEMS[item].name.toLowerCase()}`);
    if (c.purse) pack.push(coinText(c.purse));
    const alone = c.out.length < 2;
    return { have: alone ? "I've" : "We've", errand: `${alone ? "I'm" : "We're"} ${doing.charAt(0).toLowerCase()}${doing.slice(1)}`, pack: pack.length ? pack.join(", ").replace(/, ([^,]*)$/, " and $1") : "nothing yet" };
  }

  recall(id: string): void {
    const c = this.company.outWith(id);
    if (!c) return;
    this.host.recall(c);
    this.host.note({ text: `${names(c.out)} will come home`, color: "#a9c77a" });
    this.people.save();
  }

  /** The player lets someone go. */
  dismiss(id: string): void {
    if (!this.has(id)) return;
    this.release(id, "dismissed");
    this.host.note({ text: `${personOf(id).name} no longer works for you`, color: "#c9b994" });
  }

  /** Someone has had enough. */
  private quit(id: string, clock: number): void {
    const { building } = this.employee(id)!;
    this.release(id, "unhappy");
    this.company.tell(clock, { kind: "left", text: `${personOf(id).name} has left ${BUILDINGS[building].name} and your company`, building });
  }

  /** Someone who works for the player has been killed. Their death-fee, and what they were owed, is
   *  owed as a companion's is (Party.died). What they had of the player's goes back to the store; or, killed
   *  out of sight, it is returned for those left of their outing to carry ("carried"), or lies with them
   *  where they fell, with whatever else their outing had. */
  died(id: string, how?: "carried" | { map: string; at: Pt; goods?: Goods; coins?: number }): Goods {
    const e = this.employee(id);
    const carried: Goods = {};
    if (!e) return carried;
    const person = personOf(id);
    const comp = person.companion!;
    if (how === "carried") {
      for (const s of strip(this.who(id).kit)) carried[s.id] = (carried[s.id] ?? 0) + s.qty;
    }
    this.release(id, typeof how === "object" ? "lost" : "dead");
    if (typeof how === "object") {
      const { kit } = this.who(id);
      for (const [item, qty] of Object.entries(how.goods ?? {})) kit.bag.push({ id: item, qty });
      this.people.bodies[id] = { map: how.map, at: how.at, ...(how.coins ? { coins: how.coins } : {}) };
    }
    for (const [who, by] of Object.entries(comp.mourned ?? {})) this.people.sway(this.people.memory(who, personOf(who)), -by);
    this.people.memory(id, person).dead = true;
    // (Of one who was out, the outing has the news: danger.ts.)
    if (!how) this.company.tell(this.people.clock, { kind: "dead", text: `${person.name}, who worked for you, is dead`, building: e.building });
    const amount = e.wergild + e.owed;
    const to = [comp.kin, comp.inn].find((x) => x && !this.people.all[x]?.dead);
    if (amount && to) {
      this.people.wergilds.push({ who: id, to, inn: comp.inn, amount });
      this.host.note({ text: `Wergild: ${coinText(amount)}, owed to ${personOf(to).name}`, color: "#e0a070" });
    }
    this.people.save();
    return carried;
  }

  /** Gives someone a bunk in another building, with all they have on them. */
  move(id: string, building: string): boolean {
    const e = this.employee(id);
    const bunk = this.company.bunk(building);
    if (!e || !bunk || e.building === building || this.company.outWith(id)) return false;
    e.building = building;
    e.bunk = bunk;
    this.company.setPlan(id, e.plan, this.people.clock);
    this.host.sent(id);
    this.people.save();
    return true;
  }

  // ------------------------------------------------------------ money

  /** Copper a day for everyone in a building, or everyone there is. */
  bill(building?: string): number {
    return this.company.staff(building).reduce((n, e) => n + e.wage, 0);
  }

  /** What a raise would make someone's wage. */
  raised(id: string): number {
    const { wage } = this.employee(id)!;
    return wage + Math.max(1, Math.round(wage * COMPANY.raise));
  }

  raise(id: string): void {
    const e = this.employee(id);
    if (!e) return;
    e.wage = this.raised(id);
    if (e.wants && e.wage >= e.wants) delete e.wants;
    this.sway(id, COMPANY.raiseSway);
    this.people.save();
  }

  /** The player's answer to someone who has asked for more. */
  answer(id: string, yes: boolean): void {
    const e = this.employee(id);
    if (!e?.wants) return;
    if (yes) e.wage = e.wants;
    this.sway(id, yes ? COMPANY.raiseSway : -COMPANY.character.ask.refused);
    delete e.wants;
    this.people.save();
  }

  /** Someone asks for what they are worth by now, if it is time they did; unanswered, they take it for a no. */
  private asks(e: Employee, clock: number): void {
    const { ask } = COMPANY.character;
    if (e.wants) {
      if (clock - e.asked! >= ask.wait * 24) this.answer(e.id, false);
      return;
    }
    if (clock - (e.asked ?? e.since) < ask.every * 24) return;
    const { comp, kit } = this.who(e.id);
    const { wage } = rates(e.id, comp, kit, true);
    if (wage < e.wage * ask.worth || wage <= e.wage) return;
    e.wants = wage;
    e.asked = clock;
  }

  /** How someone takes it all, of an evening: unhappy, they say that they may leave, and one evening they do. */
  private mood(e: Employee, clock: number): void {
    const c = COMPANY.character;
    const opinion = this.opinion(e.id);
    if (opinion > c.unhappy) {
      if (opinion > c.unhappy + 5) delete e.warned;
      return;
    }
    if (e.warned === undefined) {
      e.warned = clock;
      this.company.tell(clock, { kind: "leaving", who: e.id, building: e.building, text: `${personOf(e.id).name} is unhappy, and speaks of leaving` });
    } else if (opinion <= LEAVE_AT || mulberry32(seed(`${e.id}~`, Math.floor(clock / 24), 2))() < c.quit * (1 - this.steady(e.id))) e.leaving = true;
  }

  /** Pays someone from the player's purse what they are owed, or as much as it holds. */
  pay(id: string): void {
    const e = this.employee(id);
    const hero = this.host.hero;
    const n = e ? Math.min(e.owed, hero.coins) : 0;
    if (!e || n <= 0) return;
    hero.coins -= n;
    this.at = this.people.clock;
    this.host.note({ text: `Paid ${personOf(id).name} ${coinText(n)}`, color: "#e0a070" });
    this.settled(e, n, true);
    this.people.save();
  }

  /** Pays what someone is owed, as far as the money set aside for wages goes. */
  private settle(e: Employee, late: boolean): void {
    const c = this.company;
    let n = -c.till(e.building, -e.owed);
    if (c.topUp) {
      for (const b of Object.keys(c.buildings)) n -= c.till(b, n - e.owed);
      const purse = Math.min(this.host.hero.coins, e.owed - n);
      this.host.hero.coins -= purse;
      n += purse;
    }
    if (n) this.settled(e, n, late);
  }


  private settled(e: Employee, n: number, late: boolean): void {
    e.owed -= n;
    this.company.enter(Math.floor(this.at / 24), { building: e.building }, { out: n, wages: n });
    if (e.owed) return;
    const good = this.opinion(e.id) < COMPANY.content;
    if (late) this.sway(e.id, COMPANY.lateSway);
    else if (good) this.sway(e.id, COMPANY.paidSway);
  }

  /** A payday, for those it falls due for. Those left unpaid mind; too late already, they leave. */
  private payday(due: Employee[]): void {
    const short = new Map<string, string[]>();
    const last = new Map<string, string[]>();
    for (const e of due) {
      const late = e.owed > 0;
      e.paid = nextPay(e.paid);
      this.at = e.paid;
      // (A day they did not turn up for is not paid.)
      if (e.absent !== Math.floor(e.paid / 24)) e.owed += e.wage;
      if (e.owed) this.settle(e, late);
      this.asks(e, e.paid);
      this.mood(e, e.paid);
      if (!e.owed) continue;
      const days = this.late(e.id);
      if (days) this.sway(e.id, -Math.round(5 * (personOf(e.id).companion!.pride ?? 1) * days));
      if (days >= LEAVE_LATE) e.leaving = true;
      else {
        const list = days === LEAVE_LATE - 1 ? last : short;
        list.set(e.building, [...(list.get(e.building) ?? []), e.id]);
      }
    }
    for (const [b, ids] of short) this.company.tell(this.at, { kind: "unpaid", building: b, text: `The till at ${BUILDINGS[b].name} is short: ${names(ids)} went unpaid` });
    for (const [b, ids] of last) this.company.tell(this.at, { kind: "leaving", building: b, text: `${names(ids)} will leave ${BUILDINGS[b].name} tomorrow unless paid` });
  }

  /** The clock wages next fall due at; Infinity with nobody to pay. What the outings did before then is
   *  reckoned first (Game.tendCompany). */
  due(): number {
    return Math.min(...this.company.staff().map((e) => nextPay(e.paid)));
  }

  /** Time passing, up to a clock: wages fall due, arrears are paid once there is money for them
   *  again, and those who have had enough of the player leave. */
  update(clock = this.people.clock): void {
    let any = false;
    this.at = clock;
    for (;;) {
      const all = this.company.staff();
      const at = Math.min(...all.map((e) => nextPay(e.paid)));
      if (!all.length || at > clock) break;
      this.payday(all.filter((e) => nextPay(e.paid) === at));
      any = true;
    }
    for (const e of this.company.staff()) {
      this.at = clock;
      if (e.owed > 0) this.settle(e, true);
      // They see what they are out at to its end first; and paid what they were owed, they may think again.
      if (!e.leaving || this.company.outWith(e.id)) continue;
      if (this.late(e.id) || this.opinion(e.id) <= COMPANY.character.unhappy) this.quit(e.id, clock);
      else delete e.leaving;
    }
    if (any) {
      this.people.save();
      if (import.meta.env?.DEV) for (const fault of misplaced(this.people)) console.error(`company: ${fault}`);
    }
  }

  // ------------------------------------------------------------ what they are issued

  /** Someone's definition and kit. */
  who(id: string): { comp: CompanionDef; kit: Hero } {
    return { comp: workerDef(personOf(id), true)!, kit: this.host.kit(id) };
  }

  /** Someone to be fitted out from their building's store, or asked for things back (not while they are
   *  out with them). */
  fitting(id: string): Fitting {
    const { building } = this.employee(id)!;
    const { name } = personOf(id);
    const { company } = this;
    return new Fitting(name, this.who(id).kit, {
      name: "the store",
      count: (item) => company.goods([building])[item] ?? 0,
      take: (item, n) => company.take(building, item, n),
      put: (item, n) => company.put(building, item, n),
    }, () => (company.outWith(id) ? `${name} is out, and will be back later` : null), () => {
      this.host.changed(id);
      this.people.save();
    });
  }
}

/** Anyone in two places at once, or a bunk with two in it: for development, and the checks. */
export function misplaced(people: People): string[] {
  const faults: string[] = [];
  const bunks = new Map<string, string>();
  for (const e of people.company.staff()) {
    if (people.party.some((m) => m.id === e.id)) faults.push(`${e.id} is in the party too`);
    if (people.strangers[e.id]?.stay) faults.push(`${e.id} has a place at an inn too`);
    if (people.all[e.id]?.dead) faults.push(`${e.id} is dead`);
    if (!people.kits[e.id]) faults.push(`${e.id} has no kit`);
    if (!personOf(e.id)) faults.push(`${e.id} is nobody`);
    const bunk = `${e.building}/${e.bunk}`;
    if (bunks.has(bunk)) faults.push(`${e.id} and ${bunks.get(bunk)} both have ${bunk}`);
    bunks.set(bunk, e.id);
  }
  const outings = Object.values(people.company.outings);
  for (const c of outings) {
    for (const id of c.out) {
      const e = people.company.employees[id];
      if (!e) faults.push(`${id} is out (${c.id}) and does not work for the company`);
      else if (e.building !== c.building) faults.push(`${id} is out (${c.id}) from another building`);
      if (outings.some((d) => d !== c && d.out.includes(id))) faults.push(`${id} is out twice`);
    }
    if (!c.out.length) faults.push(`nobody is out with ${c.id}`);
  }
  return faults;
}
