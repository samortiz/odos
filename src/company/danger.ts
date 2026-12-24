// What an outing may run into out there, worked out with none of the maps about: the foes near its way
// and its work, and what it hunts. Docs: docs/company.md, Danger.
//
// The creatures are the maps' own (WorkData.spawns), dead or hurt as they are remembered
// (People.wild, wilds.ts), and out at their own hours. An outing that meets some goes by its orders
// (Employee.orders), and so do others of the company's who are near enough to help; the fight, or the running, is worked out blow by blow (skirmish.ts). What it
// kills stays dead as long as what the player kills, and counts for the player's quests
// (People.killed); the loot goes in its pack, and the player learns nothing by it.
//
// Great beasts (CharacterDef.great), and whoever runs with them, are kept clear of, unless a
// hunt names them.

import { BADLY_HURT, awake } from "../ai";
import { ARROW_SPENT } from "../data/combat";
import { COMPANY } from "../data/company";
import { DEFS } from "../data/creatures";
import { hourOf } from "../daytime";
import type { SheetKey } from "../defs";
import type { Pt } from "../mapdata";
import { personOf } from "../people";
import { type Hero, ITEMS, type SkillId, weaponPractice } from "../rpg";
import { mulberry32 } from "../map";
import { type Haul, butcher, dressSecs, skin } from "../work";
import { fightsByMagic } from "../membermagic";
import { wildHp } from "../wilds";
import type { WorkSpawn } from "../workdata";
import type { Outing, Fight, Goods, Orders, LineMore, Shift } from "./company";
import { paceOf, seed } from "./character";
import type { LedgerHost } from "./ledger";
import { type Alert, type Sums, worth } from "./report";
import { type Routes, type Way, hoursOf } from "./routes";
import type { Spot, StepOf } from "./schedule";
import { type Fighter, type Foe, type Ground, chance, skirmish } from "./skirmish";

export type HuntStep = StepOf<"hunt">;

export const ORDERS: Orders = { meet: "unless_outmatched", fallBack: "home" };

/** In a hunt's `only`: whatever preys on people, the great beasts aside. */
export const MONSTERS = "kind:monster";

/** Creatures that keep together: a spawn group, or the groups of a pack. */
interface Band {
  key: string;
  map: string;
  at: Pt;
  groups: WorkSpawn[];
  great: boolean;
  /** It goes for people of itself. */
  fierce: boolean;
}

/** A band near a way: the part of the way gone, and how near to it that is. */
interface Passing {
  band: Band;
  part: number;
  spot: Spot;
  far: number;
  road: boolean;
}

/** One of a band that is there now. */
export interface Beast extends Foe {
  slot: string;
  up: boolean;
}

/** An outing in a fight. */
type Side = [Outing, Fight];

/** What came of meeting some: how long it took, whether the outing has had enough for the day, and
 *  what it killed. */
export interface Met {
  hours: number;
  turnBack: boolean;
  killed: SheetKey[];
}

/** What the rules here need of the ledger. */
export interface DangerHost {
  host: LedgerHost;
  routes: Routes;
  write(c: Outing, from: number, to: number, text: string, more?: LineMore): void;
  enter(c: Outing, sums: Partial<Sums>): void;
  tell(c: Outing, clock: number, kind: Alert["kind"], text: string, who?: string): void;
  unpack(c: Outing, item: string, n: number): void;
  /** Chance, for an outing's next throw of it: in its work, and in what it runs into. */
  roll(c: Outing, s: Shift): () => number;
  risk(c: Outing): () => number;
  /** Where each of an outing is at a clock. */
  posts(c: Outing, clock: number): Record<string, Spot>;
  /** An outing's fight is over, and its day goes on from a place. */
  resume(c: Outing, met: Met, at: Spot): void;
}

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const kindOf = (s: WorkSpawn) => s.kind as SheetKey;
const add = (goods: Goods, item: string, n: number) => (goods[item] = (goods[item] ?? 0) + n);
/** A walk on anything quicker than plain ground is on a road. */
const isRoad = (speed: number) => speed > 1;

/** Does a creature go for people who come near, of itself? */
const isFierce = (kind: SheetKey) => !DEFS[kind].animal || DEFS[kind].territory !== undefined;
/** Is a creature game: hunted unseen and shot, not fought? */
const isGame = (kind: SheetKey) => DEFS[kind].animal?.temperament === "skittish";

/** Is a hunt after a great beast? */
export const huntsGreat = (only?: string[]) => !!only?.some((k) => DEFS[k as SheetKey]?.great);

/** Can a kind be hunted at all: not somebody's stock or pet. */
export const huntable = (kind: SheetKey) => !!DEFS[kind] && !DEFS[kind].animal?.kept;

/** Is a kind one that a hunt is after? Any wild animal worth dressing, if it names none. */
export function hunted(kind: SheetKey, only?: string[]): boolean {
  const def = DEFS[kind];
  if (!huntable(kind)) return false;
  if (!only?.length) return !!def.animal && !!def.carcass;
  return only.includes(kind) || (only.includes(MONSTERS) && !def.animal && !def.great);
}

/** "a wolf", "3 wolves and a wolf chief". */
export function beastsText(kinds: SheetKey[]): string {
  const n = new Map<SheetKey, number>();
  for (const k of kinds) n.set(k, (n.get(k) ?? 0) + 1);
  const each = [...n].map(([k, count]) => {
    const name = DEFS[k].name.toLowerCase();
    return count === 1 ? `${/^[aeiou]/.test(name) ? "an" : "a"} ${name}` : `${count} ${plural(name)}`;
  });
  return each.join(", ").replace(/, ([^,]*)$/, " and $1");
}

/** "Ann", "Ann and Bob", "Ann, Bob and Cuthbert"; and the same by their ids. */
const list = (names: string[]) => names.join(", ").replace(/, ([^,]*)$/, " and $1");
const names = (ids: string[]) => list(ids.map((id) => personOf(id).name));

export function plural(name: string): string {
  if (/will-o/.test(name)) return name.replace("will", "wills");
  if (/(deer|sheep)\b/.test(name)) return name;
  if (/swordsman|spearman|crossbowman/.test(name)) return name.replace(/man$/, "men");
  if (/wolf$/.test(name)) return name.replace(/f$/, "ves");
  if (/(x|ch|s)$/.test(name)) return `${name}es`;
  return `${name}s`;
}

export class Danger {
  private readonly bandsOf = new Map<string, Band[]>();
  private readonly passings = new WeakMap<Way, Passing[]>();

  constructor(private readonly l: DangerHost) {}

  private get people() {
    return this.l.host.people;
  }

  // ------------------------------------------------------------ who is there

  /** A map's bands (its work data must be here). */
  private bands(map: string): Band[] {
    let list = this.bandsOf.get(map);
    if (!list) {
      const packs = new Map<string, WorkSpawn[]>();
      for (const s of this.l.routes.work(map)!.spawns) {
        const key = `${map}/${s.pack ?? s.group}`;
        packs.set(key, [...(packs.get(key) ?? []), s]);
      }
      list = [...packs].map(([key, groups]) => ({
        key, map, at: groups[0].at, groups, great: groups.some((s) => DEFS[kindOf(s)].great), fierce: groups.some((s) => isFierce(kindOf(s))),
      }));
      this.bandsOf.set(map, list);
    }
    return list;
  }

  /** Those of a band alive and about at a clock: out of its hours, one with a den is in it, and one
   *  that vanishes is gone. */
  private there(band: Band, clock: number): Beast[] {
    const { people } = this;
    return band.groups.flatMap((s) => {
      const kind = kindOf(s);
      const up = awake(s.active ?? DEFS[kind].active, hourOf(clock));
      if ((s.after && !people.settled(s.after)) || (s.until && people.settled(s.until)) || (!up && (s.den || s.vanishes || DEFS[kind].vanishes))) return [];
      return Array.from({ length: s.count }, (_, i) => `${s.group}.${i}`)
        .flatMap((slot) => {
          const hp = wildHp(people, kind, band.map, slot, clock);
          return hp > 0 ? [{ kind, slot, hp, up }] : [];
        });
    });
  }

  /** From how far off some creatures go for people, as their brains have it (ai.ts). */
  private notice(beasts: Beast[]): number {
    return Math.max(0, ...beasts.map(({ kind, up }) => {
      const def = DEFS[kind];
      if (!isFierce(kind)) return 0;
      return def.territory ?? def.aggroRadius * (def.lurks || def.deep ? 1 : up ? 1.4 : 0.6);
    }));
  }

  /** How likely some are to come on people so far from their home: 1 right by it, 0 out of their sight. */
  private near(band: Band, beasts: Beast[], far: number): number {
    const notice = this.notice(beasts);
    if (!notice) return 0;
    const reach = notice + Math.max(...band.groups.map((s) => s.spread + (s.wander ?? 1)));
    return Math.max(0, Math.min(1, 1.5 * (1 - far / reach)));
  }

  /** How well some can catch people who are passing: those as quick as they are always, a leech hardly ever
   *  (and a kraken's arms are quick enough for anybody). */
  private quick(map: string, beasts: Beast[]): number {
    const { paces } = this.l.routes.work(map)!.data;
    return Math.min(1, Math.max(0, ...beasts.filter((b) => isFierce(b.kind)).map((b) => (DEFS[b.kind].deep ? 1 : paces[b.kind].run / COMPANY.pace))));
  }

  /** How many bands go for people who work about a place. */
  perils(at: Spot, range: number): number {
    return this.bands(at.map).filter((b) => b.fierce && this.near(b, b.groups.map((s) => ({ kind: kindOf(s), slot: "", hp: 1, up: true })), Math.max(0, dist(b.at, at.at) - range)) > 0).length;
  }

  /** What the carcass of a kind is worth. */
  private prize(kind: SheetKey): number {
    const { meat, hide } = DEFS[kind].carcass ?? {};
    return (meat ? ITEMS[meat[0]].value * meat[1] : 0) + (hide ? ITEMS[hide].value : 0);
  }

  /** Where to hunt from a door: in the middle of the game that is worth most for the walk, and away from what
   *  would hunt the hunters. */
  goodHunt(door: Spot): Spot {
    const reach = COMPANY.range.hunt;
    const game = this.bands(door.map).flatMap((b) => b.groups.filter((s) => isGame(kindOf(s)) && hunted(kindOf(s))).map((s) => ({ at: s.at, worth: s.count * this.prize(kindOf(s)) })));
    let best = door;
    let most = 0;
    for (const { at } of game) {
      const n = game.filter((g) => dist(g.at, at) <= reach).reduce((sum, g) => sum + g.worth, 0);
      const worth = n / (60 + dist(door.at, at)) / (1 + this.perils({ map: door.map, at }, reach / 2));
      if (worth > most) [best, most] = [{ map: door.map, at: [Math.round(at[0]), Math.round(at[1])] }, worth];
    }
    return best;
  }

  // ------------------------------------------------------------ on the way

  /** The bands that could come on an outing along a way, in the order they are passed. */
  along(way: Way): Passing[] {
    let list = this.passings.get(way);
    if (!list) {
      const { routes } = this.l;
      const best = new Map<Band, Passing>();
      for (const { map, at, part } of routes.milestones(way)) {
        for (const band of this.bands(map)) {
          if (!band.fierce || band.great) continue;
          const far = dist(band.at, at);
          if (far < (best.get(band)?.far ?? COMPANY.danger.sight)) best.set(band, { band, far, part, spot: { map, at }, road: isRoad(routes.work(map)!.speedAt(at[0], at[1])) });
        }
      }
      list = [...best.values()].sort((a, b) => a.part - b.part);
      this.passings.set(way, list);
    }
    return list;
  }

  /** Whether an outing meets a band it passes; what comes of it if so. */
  pass(c: Outing, s: Shift, p: Passing, to: string): Met | "seen" | null {
    if (s.shunned?.includes(p.band.key)) return null;
    const beasts = this.there(p.band, c.at);
    const risk = COMPANY.danger.met.way * this.near(p.band, beasts, p.far) * this.quick(p.band.map, beasts) * (p.road ? COMPANY.danger.road : 1);
    if (!risk || this.l.risk(c)() >= risk) return null;
    return this.meet(c, s, p.band, beasts, p.spot, `on the way to ${to}`);
  }

  /** A look about them at work: whether any band near has come on them, wherever each of them is (but for
   *  those they are hunting). */
  look(c: Outing, s: Shift, map: string, places: Pt[], at: string, hunt?: HuntStep): Met | "seen" | null {
    const sought = hunt ? this.quarries(hunt) : [];
    for (const band of this.bands(map)) {
      if (sought.includes(band)) continue;
      if (!band.fierce || band.great || s.shunned?.includes(band.key)) continue;
      const far = Math.min(...places.map((p) => dist(p, band.at)));
      if (far > COMPANY.danger.sight) continue;
      const beasts = this.there(band, c.at);
      const risk = COMPANY.danger.met.work * this.near(band, beasts, far);
      if (risk && this.l.risk(c)() < risk) return this.meet(c, s, band, beasts, { map, at: places.find((p) => dist(p, band.at) === far)! }, `at ${at}`);
    }
    return null;
  }

  // ------------------------------------------------------------ meeting them

  private fighter = (id: string, clock: number): Fighter => {
    const { host } = this.l;
    return { id, kit: host.kit(id), hp: host.staff.health(id, clock).hp, ...(personOf(id).companion!.child ? { child: true as const } : {}) };
  };

  /** What someone does about foes. */
  orders(id: string): Orders {
    return this.people.company.employees[id]?.orders ?? ORDERS;
  }

  /** Others of the company's who are near enough to a place to come and help, but for those with a fight of their own, or
   *  on their way to safety. */
  private inReach(c: Outing, at: Spot, clock: number): Outing[] {
    return Object.values(this.people.company.outings).filter((o) => o !== c && !o.fight && !o.shift?.off
      && Object.values(this.l.posts(o, clock)).some((p) => p.map === at.map && dist(p.at, at.at) <= COMPANY.danger.help));
  }

  /** An outing and a band come together. Where the player could see it, it is fought for real ("seen":
   *  live.ts says when it is over); otherwise it is worked out here and now. */
  private meet(c: Outing, s: Shift, band: Band, beasts: Beast[], at: Spot, where: string): Met | "seen" {
    (s.shunned ??= []).push(band.key);
    const sides = this.begin([c, ...this.inReach(c, at, c.at)], c.at, at, where, beasts);
    for (const [o] of sides.slice(1)) if (o.shift && !o.shift.shunned?.includes(band.key)) (o.shift.shunned ??= []).push(band.key);
    const [[, f]] = sides;
    if (this.l.host.sees(c, f)) {
      c.fight = f;
      this.rally(sides);
      return "seen";
    }
    return this.workOut(sides, beasts);
  }

  /** Some creatures have set on an outing in sight of the player. */
  beset(c: Outing, clock: number, at: Spot, where: string, beasts: Beast[]): Fight {
    const sides = this.begin([c, ...this.inReach(c, at, clock)], clock, at, where, beasts);
    const [[, f]] = sides;
    c.fight = f;
    this.rally(sides);
    return f;
  }

  /** Those who come to help in a fight that is fought for real: whoever of them is in sight too. */
  private rally(sides: Side[]): void {
    const [[, f], ...others] = sides;
    const come = others.filter(([o, g]) => this.l.host.sees(o, g, sides[0][0]));
    for (const [o, g] of come) o.fight = g;
    f.helpers = come.length ? names(come.flatMap(([o]) => o.out)) : undefined;
  }

  private ground(map: string, beasts: Beast[]): Ground {
    const { host, routes } = this.l;
    return { clip: host.clip, run: host.run, paces: routes.work(map)!.data.paces, gap: Math.max(3, this.notice(beasts) * 0.8) };
  }

  /** What some carry between them, one by one. */
  private pack = (cs: Outing[]) => cs.flatMap((c) => Object.entries(c.pack)).flatMap(([item, n]) => new Array<string>(n).fill(item));

  /** An outing (the first) and some creatures come together, with others near it: whether each of them will fight or run
   *  is by their orders, and how they judge their chances all together. The others who would only run stay out of it. */
  private begin(all: Outing[], clock: number, at: Spot, where: string, beasts: Beast[]): Side[] {
    const each = all.map((c) => ({ c, us: c.out.map((id) => this.fighter(id, clock)) }));
    const able = each.flatMap((x) => x.us).filter((u) => this.orders(u.id).meet !== "run");
    const odds = able.length ? chance(able, beasts, this.ground(at.map, beasts), this.pack(all), this.l.risk(all[0])) : 0;
    const outmatched = odds < COMPANY.danger.outmatched;
    const runs = ({ id }: Fighter) => {
      const { meet } = this.orders(id);
      return meet === "run" ? "told" : outmatched && meet === "unless_outmatched" ? "outmatched" : null;
    };
    const sides = each.filter(({ us }, i) => !i || us.some((u) => !u.child && !runs(u)));
    const helpers = sides.slice(1).flatMap(({ c }) => c.out);
    return sides.map(({ c, us }, i): Side => {
      const grown = us.filter((u) => !u.child);
      const nerve = this.unnerved(grown.filter((u) => !runs(u)), clock, odds);
      const shy = grown.filter((u) => runs(u) || nerve.includes(u.id));
      const run = !grown.length || shy.length < grown.length ? undefined : shy.every((u) => runs(u) === "told") ? "told" : shy.some(runs) ? "outmatched" : "nerve";
      for (const { id, kit } of grown) if (!kit.armed && !fightsByMagic(kit)) this.l.host.staff.minds(id, COMPANY.character.unarmed);
      return [c, {
        since: clock, map: at.map, at: at.at, where, beasts: beasts.map(({ kind, slot }) => ({ kind, slot })), ...(run ? { run } : {}), ...(shy.length ? { shy: shy.map((u) => u.id) } : {}),
        ...(i ? { aids: names(each[0].c.out) } : helpers.length ? { helpers: names(helpers) } : {}),
        hp: Object.fromEntries(us.map((u) => [u.id, u.hp])), hours: 0, killed: [], dead: [], told: [],
      }];
    });
  }

  /** Those who can't face a fight as likely to go ill as this: the steadier stand. */
  private unnerved(us: Fighter[], clock: number, odds: number): string[] {
    const { staff } = this.l.host;
    const shy = us.filter(({ id, child }) => !child && mulberry32(seed(`${id}!`, Math.floor(clock * 100), 0))() < COMPANY.character.nerve * (1 - staff.steady(id)) * (1 - odds)).map((u) => u.id);
    for (const id of shy) staff.slipped(id, "ran");
    return shy;
  }

  /** Those of a map in these spawn slots who are alive at a clock. */
  beasts(map: string, slots: (string | undefined)[], clock: number): Beast[] {
    return this.bands(map).flatMap((b) => this.there(b, clock)).filter((b) => slots.includes(b.slot));
  }

  /** The rest of a fight the player has gone from, for all who were in it. */
  finish(c: Outing): void {
    const slots = new Set(c.fight!.beasts.map((b) => b.slot));
    const sides = Object.values(this.people.company.outings)
      .filter((o) => o.fight && (o === c || (o.fight.map === c.fight!.map && o.fight.beasts.some((b) => b.slot && slots.has(b.slot)) && !this.l.host.fighting(o))))
      .sort((a, b) => Number(b === c) - Number(a === c)).map((o): Side => [o, o.fight!]);
    const f = c.fight!;
    const { map, at } = f;
    const met = this.workOut(sides, this.beasts(map, [...new Set(sides.flatMap(([, g]) => g.beasts.map((b) => b.slot)))], f.since + f.hours));
    this.l.resume(c, met, { map, at });
  }

  /** A fight, or what is left of it, worked out blow by blow, for all who are in it. Returns what came of it for the first;
   *  the days of those who came to help go on from here. */
  private workOut(sides: Side[], beasts: Beast[]): Met {
    const [[c, f]] = sides;
    const { host } = this.l;
    const ground = beasts.length ? this.ground(f.map, beasts) : null;
    const us = sides.flatMap(([o, g]) => o.out.map((id) => ({
      ...this.fighter(id, g.since + g.hours), ...(g.shy?.includes(id) ? { shy: true as const } : {}), ...(this.orders(id).meet === "fight" ? { stands: true as const } : {}),
    })));
    const out = ground && skirmish(us, beasts, sides.every(([, g]) => g.run), ground, this.pack(sides.map(([o]) => o)), this.l.risk(c));
    if (out) {
      for (const [, g] of sides) g.hours += hoursOf(out.secs);
      const end = f.since + f.hours;

      // What was drunk is gone, and they have learned by it.
      for (const item of out.pack) {
        const of = sides.find(([o]) => o.pack[item])![0];
        this.l.unpack(of, item, 1);
        this.l.enter(of, { gone: ITEMS[item].value });
      }
      for (const [i, item] of out.bags) us[i].kit.remove(item, 1);
      for (const [i, item] of out.arrows) us[i].kit.spendArrow(item);
      const hard = Math.max(...beasts.map((b) => DEFS[b.kind].xp));
      out.us.forEach((u, i) => {
        const { kit, id } = us[i];
        kit.drawn = null;
        for (const [skill, n] of Object.entries(u.landed) as [SkillId, number][]) kit.practise(skill, n * weaponPractice(kit.skills[skill].level, "foe", hard));
        if (u.taken) kit.practise("toughness", u.taken / 4);
        if (u.raw && kit.shielded) kit.practise("shield", u.raw / 3);
        if (u.hp !== us[i].hp) host.staff.wound(id, u.hp, end);
      });
      // The creatures: dead, or left hurt.
      beasts.forEach((b, i) => {
        const hp = out.foes[i];
        if (hp >= b.hp) return;
        if (hp > 0) this.mark(f.map, b.slot, { hp, at: end });
        else {
          f.told.push(...this.kill(f.map, b, end));
          for (const [, g] of sides) g.killed.push(b.kind);
        }
      });
    }
    const dead = new Set(us.filter((_, i) => out && out.us[i].hp <= 0).map((u) => u.id));
    const mets = sides.map(([o, g], i): Met => {
      const gone = o.out.filter((id) => dead.has(id));
      // With nobody left of them, they lie where they fell.
      if (gone.length === o.out.length) return this.lost(o, g);
      for (const id of gone) this.carry(o, g, id);
      if (o.shift) o.shift.busy = g.since + g.hours;
      // (Those who were set on take what the dead had.)
      return this.over(o, g, !out ? "won" : g.run ? "fled" : out.end, !i);
    });
    sides.slice(1).forEach(([o, g], i) => {
      // (They go on from where they were when they came.)
      const at = o.out.length ? this.l.posts(o, g.since)[o.out[0]] : undefined;
      o.fight = g;
      this.l.resume(o, mets[i + 1], at ? { map: at.map, at: at.at } : { map: g.map, at: g.at });
    });
    return mets[0];
  }

  /** One of an outing is dead, and those left carry their things home. */
  private carry(c: Outing, f: Fight | undefined, id: string): void {
    const { staff } = this.l.host;
    f?.dead.push(personOf(id).name);
    this.l.tell(c, f ? f.since + f.hours : c.at, "dead", `${personOf(id).name} is dead${f ? `, killed by ${beastsText(f.beasts.map((b) => b.kind))}` : ""}`, id);
    for (const [item, n] of Object.entries(staff.died(id, "carried"))) add(c.pack, item, n);
    for (const left of c.out) staff.mourn(left);
  }

  /** One of an outing has been killed in sight of the player, at a point: the last of them lies there
   *  with all they had. */
  fell(c: Outing, id: string, at: Spot, clock: number): void {
    const f = c.fight;
    if (c.out.length > 1) {
      this.carry(c, f, id);
      if (!f) this.l.write(c, clock, clock, `${personOf(id).name} was killed`, { bad: true, by: [id] });
    } else if (f) {
      [f.map, f.at] = [at.map, at.at];
      this.lost(c, f);
    } else {
      this.l.write(c, clock, clock, `${personOf(id).name} was killed`, { bad: true });
      this.l.tell(c, clock, "dead", `${names(c.out)} ${c.out.length > 1 ? "are" : "is"} dead, and lie${c.out.length > 1 ? "" : "s"} in ${this.l.routes.mapName(at.map)}`);
      this.bury(c, at);
    }
  }

  /** Nobody is left: they lie where they fell, and one of them has the pack. */
  private bury(c: Outing, at: Spot): void {
    const spot = this.l.routes.ground(at) ?? at;
    const bundle = { goods: { ...c.pack }, coins: c.purse };
    this.l.enter(c, { out: c.purse, gone: worth(c.pack) });
    c.pack = {};
    c.supplies = {};
    c.purse = 0;
    [...c.out].forEach((id, i) => this.l.host.staff.died(id, { map: spot.map, at: [spot.at[0] + (i % 3) * 0.6, spot.at[1] + Math.floor(i / 3) * 0.6], ...(i ? {} : bundle) }));
  }

  private lost(c: Outing, f: Fight): Met {
    const end = f.since + f.hours;
    const all = beastsText(f.beasts.map((b) => b.kind));
    this.l.write(c, f.since, end, `${this.came(f, all)}, ${f.killed.length ? `and killed ${beastsText(f.killed)}, but` : "and"} ${c.out.length > 1 ? "nobody lived" : "was killed"}`, { bad: true });
    for (const text of f.told) this.l.write(c, end, end, text);
    this.l.tell(c, end, "dead", `${names(c.out)} met ${all}, and ${c.out.length > 1 ? "lie" : "lies"} dead in ${this.l.routes.mapName(f.map)}`);
    this.bury(c, { map: f.map, at: f.at });
    return { hours: f.hours, turnBack: true, killed: f.killed };
  }

  /** How a fight came about. */
  private came(f: Fight, beasts: string): string {
    return f.aids ? `Went to help ${f.aids} against ${beasts}` : `Met ${beasts} ${f.where}${f.helpers ? `, and ${f.helpers} came to help` : ""}`;
  }

  /** A fight is over, and some of the outing have lived: they take what the dead had (`spoils`), and it is written down. */
  over(c: Outing, f: Fight, how: "won" | "fled" | "lost", spoils = true): Met {
    const { host } = this.l;
    const end = f.since + f.hours;
    const got: Goods = {};
    if (how === "won" && spoils) {
      const rng = this.l.risk(c);
      const before = c.purse;
      for (const kind of f.killed) {
        const { loot } = DEFS[kind];
        if (loot?.coins) c.purse += loot.coins[0] + Math.floor(rng() * (loot.coins[1] - loot.coins[0] + 1));
        for (const [item, odds] of loot?.items ?? []) if (rng() < odds) add(got, item, 1);
      }
      for (const [item, n] of Object.entries(got)) add(c.pack, item, n);
      this.l.enter(c, { in: c.purse - before, got: worth(got) });
    }
    const many = f.beasts.length > 1;
    const killed = f.killed.length ? `killed ${beastsText(f.killed)}` : "";
    const child = c.out.every((id) => personOf(id).companion!.child);
    const went = how === "won" ? (f.killed.length === f.beasts.length ? `and killed ${many ? "them" : "it"}` : f.helped ? (f.helpers || f.aids ? `and saw ${many ? "them" : "it"} off together` : `and ${killed || "came through it"}, with help`) : killed ? `and ${killed}: the rest made off` : `and drove ${many ? "them" : "it"} off`)
      : f.run === "outmatched" ? `${many ? "who were" : "which was"} more than a match for them, and ran`
        : f.run === "nerve" ? "lost heart, and ran" : f.run === "told" || child ? "and ran" : `fought${killed ? ` and ${killed}` : ""}, and had to run`;
    const bad = how !== "won" || f.dead.length > 0;
    const ran = f.run ? [] : f.shy ?? [];
    const shy = ran.map((id) => personOf(id).name);
    this.l.write(c, f.since, end, `${this.came(f, beastsText(f.beasts.map((b) => b.kind)))}, ${went}`, { ...(Object.keys(got).length ? { goods: got } : {}), ...(bad ? { bad: true } : {}) });
    if (shy.length) this.l.write(c, f.since, f.since, `${list(shy)} ran, and left the fight to the others`, { bad: true, by: ran });
    if (f.dead.length) this.l.write(c, end, end, `${list(f.dead)} ${f.dead.length > 1 ? "were" : "was"} killed`, { bad: true, who: list(f.dead) });
    const state = c.out.map((id) => ({ id, ...host.staff.health(id, end) }));
    const hurt = state.filter((u) => u.hp < u.max * 0.75 && u.hp < (f.hp[u.id] ?? u.max));
    if (hurt.length) this.l.write(c, end, end, `Hurt: ${hurt.map((u) => `${personOf(u.id).name} (${u.hp} of ${u.max} HP)`).join(", ")}`, { bad: true, by: hurt.map((u) => u.id) });
    for (const text of f.told) this.l.write(c, end, end, text);
    const turnBack = bad || state.some((u) => u.hp < u.max * BADLY_HURT && this.orders(u.id).meet !== "fight");
    if (turnBack && !c.shift?.off) this.l.tell(c, end, "met", `${names(c.out)} met ${beastsText(f.beasts.map((b) => b.kind))} in ${this.l.routes.mapName(f.map)} and ${how === "won" ? "came back hurt" : "ran for safety"}`);
    return { hours: f.hours, turnBack, killed: f.killed };
  }

  private mark(map: string, slot: string | undefined, state: { hp: number; at: number } | { dead: number }): void {
    if (!slot) return;
    (this.people.wild[map] ??= {})[slot] = state;
    this.l.host.wild(map, slot, "dead" in state ? 0 : state.hp);
  }

  /** One of the wild is dead by an outing's hand. Returns a line for each quest that is the last kill of. */
  kill(map: string, b: { kind: SheetKey; slot?: string }, clock: number): string[] {
    this.mark(map, b.slot, { dead: clock });
    const notes = this.people.killed(b.kind);
    for (const n of notes) this.people.company.tell(clock, { kind: "hunt", text: `${n.text} (your people's doing)` });
    return notes.map((n) => `That hunt is done. ${n.text}`);
  }

  // ------------------------------------------------------------ hunting

  /** The bands a hunt could go for, were they there: those it is after, in its range. */
  quarries(step: HuntStep): Band[] {
    return this.bands(step.at.map).filter((b) => dist(b.at, step.at.at) <= step.range
      && b.groups.some((s) => hunted(kindOf(s), step.only))
      && (!b.great || b.groups.some((s) => DEFS[kindOf(s)].great && step.only?.includes(s.kind))));
  }

  /** The chance that someone brings down one of a kind that would run from them, with whichever of their
   *  weapons does it best. */
  private aim(kit: Hero, kind: SheetKey): number {
    return this.shot(kit, kind).odds;
  }

  private shot(kit: Hero, kind: SheetKey): { odds: number; arm: number | null } {
    const [far, near] = [false, true].map((close) => {
      const arm = kit.armFor(close);
      return { arm, odds: kit.holding(arm, () => this.odds(kit, kind)) };
    });
    return near.odds > far.odds ? near : far;
  }

  private odds(kit: Hero, kind: SheetKey): number {
    const { hunt } = COMPANY;
    const def = DEFS[kind];
    const far = kit.shoots;
    if (!far && def.animal?.flies) return 0;
    const plus = kit.usesArrows ? ITEMS[kit.nockable() ?? ""]?.ammo?.damage ?? 0 : 0;
    const [lo, hi] = kit.damage.map((n) => n + plus);
    const sure = far ? hunt.shot + hunt.level * (kit.skill(kit.weaponSkill) - 1) : hunt.hand;
    return Math.min(0.95, sure) * Math.min(1, (2 * ((lo + hi) / 2)) / def.maxHp);
  }

  /** An outing's hunt goes on: it sets out after the band best worth it, and when it is upon it, hunts or fights
   *  it and dresses what it has killed. `left`: hours until the hunt is over. Says how long the next
   *  part takes, or that there is no more to be had, and whether they have had enough for the day. */
  hunt(c: Outing, s: Shift, step: HuntStep, h: NonNullable<Shift["hunt"]>): { hours: number; turnBack?: boolean } | "time" | "bare" | "seen" {
    const { hunt, rates } = COMPANY;
    const clock = c.at;
    const bands = this.quarries(step);
    h.dressing = undefined;
    if (h.after) {
      const band = bands.find((b) => b.key === h.after);
      h.after = undefined;
      if (band) return this.upon(c, s, step, band);
    }
    const run = c.out.every((id) => this.orders(id).meet === "run");
    let next: Band | null = null;
    let far = 0;
    let most = -1;
    let later = Infinity;
    for (const b of bands) {
      if (s.shunned?.includes(b.key)) continue;
      const there = this.there(b, clock);
      if (!there.length) continue;
      const game = there.filter((x) => isGame(x.kind) && hunted(x.kind, step.only));
      if (game.length ? !c.out.some((id) => game.some((x) => this.aim(this.l.host.kit(id), x.kind) > 0)) : run) continue;
      if ((h.bolted[b.key] ?? 0) > clock) {
        later = Math.min(later, h.bolted[b.key]);
        continue;
      }
      // They go for what is worth most for the time it takes, by the chance that they bring it down.
      const d = dist(b.at, h.at);
      const prize = Math.max(...(game.length ? game : there).map((x) => this.prize(x.kind) * (game.length ? Math.max(...c.out.map((id) => this.aim(this.l.host.kit(id), x.kind))) : 1)));
      const worth = (prize + 1) / (d / COMPANY.pace + hunt.search);
      if (worth > most) [next, far, most] = [b, d, worth];
    }
    const left = s.end! - clock;
    // All that is left has run from them: they let it settle. What keeps other hours may yet come out.
    if (!next) {
      const wait = later - clock;
      return wait < left ? { hours: wait } : later < Infinity ? "time" : bands.some((b) => !s.shunned?.includes(b.key)) && COMPANY.look < left ? { hours: COMPANY.look } : "bare";
    }
    const hours = hoursOf((far / COMPANY.pace + hunt.search) / (rates.hunt * paceOf(s, c.out)));
    if (hours > left) return "time";
    h.after = next.key;
    h.at = next.at;
    return { hours };
  }

  /** They have come up with a band. */
  private upon(c: Outing, s: Shift, step: HuntStep, band: Band): { hours: number; turnBack?: boolean } | "seen" {
    const { host } = this.l;
    const there = this.there(band, c.at);
    const game = there.filter((b) => isGame(b.kind) && hunted(b.kind, step.only));
    const killed: SheetKey[] = [];
    if (game.length) {
      const rng = this.l.roll(c, s);
      const left = [...game];
      for (const id of c.out) {
        const b = left[0];
        const kit = host.kit(id);
        if (!b || personOf(id).companion!.child) continue;
        const { odds, arm } = this.shot(kit, b.kind);
        if (!odds) continue;
        const hit = rng() < odds;
        kit.holding(arm, () => {
          const arrow = kit.usesArrows ? kit.nockable() : null;
          if (arrow && rng() < ARROW_SPENT) kit.spendArrow(arrow);
          kit.practise(kit.weaponSkill, weaponPractice(kit.skills[kit.weaponSkill].level, hit ? "tame" : "air"));
        });
        if (!hit) continue;
        left.shift();
        killed.push(b.kind);
        for (const text of this.kill(band.map, b, c.at)) this.l.write(c, c.at, c.at, text);
        for (const [item, odds] of DEFS[b.kind].loot?.items ?? []) if (rng() < odds) this.bag(c, s, item, 1);
      }
      s.hunt!.bolted[band.key] = c.at + COMPANY.hunt.bolts;
    } else if (there.length) {
      s.hunt!.upon = true;
      const met = this.meet(c, s, band, there, { map: band.map, at: band.at }, `at ${step.at.name}`);
      if (met === "seen") return met;
      s.hunt!.upon = undefined;
      return met.turnBack || !c.out.length ? met : { hours: met.hours + this.bagged(c, s, step, met.killed) };
    }
    return { hours: this.bagged(c, s, step, killed) };
  }

  /** What a hunt has killed is counted, and dressed. Returns the hours it takes. */
  bagged(c: Outing, s: Shift, step: HuntStep, killed: SheetKey[]): number {
    const h = s.hunt!;
    for (const k of killed) h.bagged[k] = (h.bagged[k] ?? 0) + 1;
    const hours = step.dress === false ? 0 : hoursOf(this.dress(c, s, killed) / COMPANY.rates.hunt);
    h.dressing = hours ? true : undefined;
    return hours;
  }

  /** The spawn slots of those a hunt is after (Shift.hunt.after). */
  slots(map: string, key: string): string[] {
    return this.bands(map).find((b) => b.key === key)?.groups.flatMap((g) => Array.from({ length: g.count }, (_, i) => `${g.group}.${i}`)) ?? [];
  }

  private bag(c: Outing, s: Shift, item: string, n: number): void {
    add(c.pack, item, n);
    add(s.got, item, n);
    this.l.enter(c, { got: ITEMS[item].value * n });
  }

  /** Whoever is best at it of those with a knife. */
  dresser(outing: string[], skill: "butchery" | "skinning"): { id: string; kit: Hero; level: number } | null {
    const able = outing.map((id) => ({ id, kit: this.l.host.kit(id) })).map((x) => ({ ...x, level: x.kit.skill(skill) })).filter((x) => x.level > 0 && x.kit.hasTool("knife"));
    return able.sort((a, b) => b.level - a.level)[0] ?? null;
  }

  /** Cuts up and skins what they have killed. Returns the seconds it takes. */
  private dress(c: Outing, s: Shift, killed: SheetKey[]): number {
    const { hunt } = s;
    let secs = 0;
    for (const kind of killed) {
      const { carcass } = DEFS[kind];
      if (!carcass) continue;
      const rng = this.l.roll(c, s);
      for (const [skill, work] of [
        ["butchery", carcass.meat && ((level: number) => butcher(carcass.meat!, level, rng))],
        ["skinning", carcass.hide && ((level: number) => skin(carcass.hide!, level, rng))],
      ] as ["butchery" | "skinning", ((level: number) => Haul) | undefined][]) {
        if (!work) continue;
        const hand = this.dresser(c.out, skill);
        if (!hand) {
          hunt!.undressed = true;
          continue;
        }
        const haul = work(hand.level);
        for (const [item, n] of haul.goods) this.bag(c, s, item, n);
        hand.kit.practise(skill, haul.xp);
        secs += dressSecs(skill, hand.level);
      }
    }
    return secs;
  }
}
