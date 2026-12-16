// What a company makes: the measure COMPANY.rates and the wages are tuned by (docs/company.md, Balance).
// `npm run companystats` prints it (tools/companystats.mjs). Each figure is some people's days worked out by the
// game's own ledger and staff, from the same maps, shops, dangers and people for hire, with nothing drawn.
//
// For every town's building, each kind of work, and some ranks: one person of a calling fit for it, with the
// gear they come with and the plain tools of their work, works a plain day near home and sells what they have to whoever in town gives most for
// it. Then a cook and a brewer, who go out gathering with somebody and then make what pays best of it; and a
// pedlar between two towns, with a guard. `ratio` is what they
// bring in, less what they pay out, for each copper of wages: the aim is RATIO. What is left unsold counts for
// UNSOLD of its worth.

import { employeesFrom } from "../src/company/days";
import { Ledger, openWares } from "../src/company/ledger";
import { addSums, noSums } from "../src/company/report";
import { Routes } from "../src/company/routes";
import { HOME, clockText, type Step, type WorkKind } from "../src/company/schedule";
import { Staff, misplaced } from "../src/company/staff";
import { BUILDINGS, COMPANY } from "../src/data/company";
import { DEFS } from "../src/data/creatures";
import type { CallingId, Rank } from "../src/data/hirelings";
import { DISHES } from "../src/data/dishes";
import { mulberry32 } from "../src/map";
import { Party } from "../src/party";
import { PEOPLE, personOf } from "../src/people";
import { POTION_RECIPES } from "../src/potions";
import { dishKey, keyResult, potFor, potionKey } from "../src/recipes";
import { Hero, ITEMS } from "../src/rpg";
import type { WorldIndex } from "../src/schedule";
import { makeStranger, strangersFrom } from "../src/strangers";
import { People } from "../src/talk";

/** What the work of well-run people should come to for each copper of its wages. */
export const RATIO: [number, number] = [2, 3];

const UNSOLD = 0.5;
/** Recipes tried for a few days each, to find the best. */
const TRIED = 6;

export interface Files {
  world: WorldIndex;
  explorer: { animations: Record<string, { frames: unknown[]; fps: number }>; move_speed_world_units_per_s: { run: number } };
  landscape: { assets?: Record<string, { name: string; decor?: boolean }> }[];
}

type Say = (line: string) => void;
const START = 24 * 3;
const ranks: Rank[] = ["green", "able", "seasoned", "master"];
const tick = () => new Promise((r) => setTimeout(r, 0));

/** A company on its own, with no game round it. */
class Sim {
  readonly people = new People();
  readonly staff: Staff;
  readonly ledger: Ledger;
  readonly rng: () => number;

  constructor(f: Files, routes: Routes, seed: number) {
    const { people } = this;
    const hero = new Hero();
    this.rng = mulberry32(seed);
    people.clock = START;
    this.use();
    const none = () => {};
    const party = new Party({ hero, people, note: none, bark: none, near: () => true, changed: none, joined: none, left: none, fromCompany: none });
    this.staff = new Staff({
      hero, people, kit: (id) => party.kit(id), note: none, changed: none, fromParty: none, sent: none, left: none, doing: () => "", recall: none,
    });
    const small = new Set(f.landscape.flatMap((l) => Object.values(l.assets ?? {})).filter((a) => a.decor).map((a) => a.name));
    this.ledger = new Ledger({
      people, kit: (id) => party.kit(id), small: (name) => small.has(name), picked: none, placed: () => false, moved: none, staff: this.staff, wild: none,
      sees: () => false, fighting: () => false,
      clip: (state) => {
        const a = f.explorer.animations[`${state}_s`];
        return a ? a.frames.length / (a.fps * (DEFS.explorer.animSpeed[state] ?? 1)) : 1;
      },
      run: f.explorer.move_speed_world_units_per_s.run,
    }, routes);
  }

  /** Its people are the ones there are (there is one of each list in the game). */
  private use(): void {
    strangersFrom(() => this.people.strangers);
    employeesFrom(() => this.people.company);
  }

  buy(building: string): void {
    this.people.company.buy(building, this.people.clock);
    this.people.company.till(building, 1e6);
  }

  /** Someone new works here, with what they have of their own, and the plain tools of their work. */
  hire(building: string, calling: CallingId, rank: Rank): string {
    this.use();
    const { people, staff } = this;
    const s = makeStranger(this.rng, { calling, rank, taken: Object.values(people.strangers) });
    people.strangers[s.id] = s;
    people.memory(s.id, personOf(s.id)).opinion = 10;
    staff.hire(s.id, building);
    const tools: Partial<Record<CallingId, string[]>> = { fisher: ["fishing_rod", "belt_knife"], hunter: ["skinning_knife"], cook: ["belt_knife"], brewer: ["quarterstaff"], pedlar: ["quarterstaff"], forager: ["quarterstaff"] };
    for (const item of tools[calling] ?? []) {
      people.company.put(building, item, 1);
      staff.fitting(s.id).offer(item);
    }
    people.company.buildings[building].goods = {};
    return s.id;
  }

  /** Some who keep a schedule together, or each by themselves. */
  work(ids: string[], days: Step[][], alone = false): void {
    const { company, clock } = this.people;
    const plan = company.addPlan(days).id;
    for (const id of ids) {
      if (alone) company.setAlone(id, true, clock);
      company.setPlan(id, plan, clock);
    }
  }

  async days(n: number): Promise<void> {
    const { people, staff, ledger } = this;
    const end = people.clock + n * 24;
    while (people.clock < end) {
      people.clock += 1;
      for (let pay = staff.due(); pay <= people.clock; pay = staff.due()) {
        while (!ledger.tend(pay)) await tick();
        staff.update(pay);
      }
      while (!ledger.tend(people.clock)) await tick();
      staff.update(people.clock);
    }
  }

  /** The books, all together. */
  get sums() {
    const { company } = this.people;
    return [...company.books, ...Object.values(company.totals)].reduce((all, b) => addSums(all, b), noSums());
  }
}

export interface Result {
  town: string;
  work: string;
  rank: string;
  wages: number;
  made: number;
  /** Worth of what was left in the store, unsold. */
  left: number;
  dead: number;
  days: number;
}

const ratio = (r: Result) => (r.made + UNSOLD * r.left) / Math.max(1, r.wages);
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

export async function companyStats(f: Files, o: { days: number; tries: number; only: string; town: string; show: boolean }, say: Say): Promise<Result[]> {
  const routes = new Routes({ maps: f.world.maps, places: f.world.places ?? {} });
  const all: Result[] = [];
  const towns = Object.entries(BUILDINGS).filter(([, b]) => b.town);
  const homes = towns.filter(([, b]) => !o.town || b.town === o.town);
  const keepers = Object.keys(PEOPLE).filter((id) => PEOPLE[id].shop);
  /** Those who keep a shop in a building's town, and stay there. */
  const inTown = (sim: Sim, building: string) => keepers.filter((who) => {
    const haunts = sim.ledger.haunts(who);
    return haunts.length && haunts.every((h) => h.map === BUILDINGS[building].map);
  });
  /** Those in town who give most for some goods, and what for. */
  const buyers = (sim: Sim, building: string, goods: Record<string, number>): string[] => {
    const clock = sim.people.clock;
    const bids = inTown(sim, building).map((who) => {
      const m = sim.ledger.market(who, [], clock);
      return { who, worth: Object.entries(goods).reduce((n, [i, k]) => n + (m.offer(i) ?? 0) * k, 0) };
    }).filter((b) => b.worth > 0).sort((a, b) => b.worth - a.worth);
    return bids.slice(0, 3).map((b) => b.who);
  };
  /** Waits for the maps round somewhere. */
  const ready = async (sim: Sim, building: string) => {
    while (!routes.work(BUILDINGS[building].map)) await tick();
    for (const who of inTown(sim, building)) for (const h of sim.ledger.haunts(who)) while (routes.way(routes.door(building), h) === undefined) await tick();
  };
  const sells = (who: string[]): Step[] => who.map((w) => ({ do: "sell", who: w, goods: "found" }));
  const back: Step[] = [{ do: "dropoff", at: HOME, goods: "found", coins: true }, { do: "rest", at: HOME }];
  const tally = (town: string, work: string, rank: string, sims: Sim[]) => {
    const s = sims.map((x) => x.sums);
    const r: Result = {
      town, work, rank, days: o.days, wages: mean(s.map((x) => x.wages)) / o.days, made: mean(s.map((x) => x.in - (x.out - x.wages))) / o.days,
      left: mean(sims.map((x) => [...Object.entries(x.people.company.goods(Object.keys(x.people.company.buildings))), ...Object.values(x.people.company.outings).flatMap((c) => Object.entries(c.pack))].reduce((n, [i, k]) => n + ITEMS[i].value * k, 0))) / o.days,
      dead: mean(sims.map((x) => Object.values(x.people.all).filter((m) => m.dead).length)),
    };
    all.push(r);
    if (o.show) for (const x of sims.slice(0, 1)) {
      const { company } = x.people;
      for (const a of company.alerts.filter((a) => a.kind === "dead")) say(`    ${a.text}`);
      for (const rep of company.reports.slice(0, 5)) for (const l of rep.lines) say(`    day ${rep.day} ${clockText(l.from)} ${l.bad ? "! " : ""}${l.text}${l.goods ? ` ${JSON.stringify(l.goods)}` : ""}`);
    }
    say(`  ${work.padEnd(40)}${rank.padEnd(9)} wages ${r.wages.toFixed(1).padStart(6)}  made ${r.made.toFixed(1).padStart(7)}  unsold ${r.left.toFixed(1).padStart(6)}  ratio ${ratio(r).toFixed(2).padStart(5)}${r.dead ? `  dead ${r.dead.toFixed(1)}` : ""}`);
  };
  const tries = <T>(make: (seed: number) => Promise<T>) => Promise.all(Array.from({ length: o.tries }, (_, i) => i)).then(async (list) => {
    const out: T[] = [];
    for (const i of list) out.push(await make(1000 + i * 77));
    return out;
  });
  const work: [WorkKind, CallingId][] = [["forage", "forager"], ["fish", "fisher"], ["chop", "woodcutter"], ["hunt", "hunter"]];
  const wants = (name: string) => !o.only || name.includes(o.only);
  for (const [home, b] of homes) {
    say(`${b.town}, ${b.name}`);
    const probe = new Sim(f, routes, 1);
    probe.buy(home);
    await ready(probe, home);
    /** A day of some work near home, from the hour most of it can be had, and what comes of it in a few days. */
    const day = (what: WorkKind): Step => ({ do: what, at: { ...probe.ledger.goodSpot(what, home), name: "work" }, range: what === "hunt" ? COMPANY.range.hunt : 35, from: 7, until: 15 });
    const found: Partial<Record<WorkKind, Record<string, number>>> = {};
    for (const [what, calling] of work) {
      if (!wants(what) && !wants("pot")) continue;
      const sim = new Sim(f, routes, 5);
      sim.buy(home);
      sim.work([sim.hire(home, calling, "able")], [[day(what), ...back]]);
      await sim.days(5);
      found[what] = sim.people.company.goods([home]);
      if (!wants(what)) continue;
      const who = buyers(sim, home, found[what]!);
      if (!who.length) {
        say(`  ${what}: nobody in town buys what there is (${Object.keys(found[what]!).join(", ") || "nothing"})`);
        continue;
      }
      for (const rank of ranks) {
        tally(b.town!, what, rank, await tries(async (seed) => {
          const s = new Sim(f, routes, seed);
          s.buy(home);
          s.work([s.hire(home, calling, rank)], [[day(what), ...sells(who), ...back]]);
          await s.days(o.days);
          for (const fault of misplaced(s.people)) say(`FAULT ${fault}`);
          return s;
        }));
      }
    }
    // Somebody at the pot, and somebody to gather for them: the recipe that is worth most of what there is.
    if (wants("pot")) for (const [mode, calling] of [["brew", "brewer"], ["cook", "cook"]] as const) {
      const sources: [WorkKind, CallingId][] = mode === "brew" ? [["forage", "forager"]] : [["fish", "fisher"], ["forage", "forager"]];
      for (const [what, gatherer] of sources) {
        const have = new Map(Object.entries(found[what] ?? {}));
        // A cook with a forager buys what else they need in town.
        const wares = new Map<string, string>();
        if (mode === "cook" && what === "forage") for (const who of inTown(probe, home)) for (const w of openWares(who)) if (!have.has(w.item)) {
          wares.set(w.item, who);
          have.set(w.item, 20);
        }
        // (For the cook, herbs and roots come with it.)
        if (mode === "cook") for (const [i, n] of Object.entries(found.forage ?? {})) have.set(i, n);
        const keys = mode === "cook" ? Object.keys(DISHES).map(dishKey) : POTION_RECIPES.map((r) => potionKey(r.id));
        const likely: { key: string; who: string[]; bought: string[]; worth: number }[] = [];
        for (const key of new Set(keys)) {
          const makes = keyResult(key);
          const pot = makes && potFor(key, have).items;
          if (!makes || !pot) continue;
          // As often as the scarcest thing in it allows.
          const times = Math.min(4, ...[...new Set(pot)].map((i) => have.get(i)! / 5 / pot.filter((x) => x === i).length));
          const who = buyers(probe, home, { [makes]: 1 });
          const bought = [...new Set(pot.filter((i) => wares.has(i)))];
          if (who.length) likely.push({ key, who, bought, worth: (probe.ledger.market(who[0], [], probe.people.clock).offer(makes)! * (DISHES[makes]?.makes ?? 1) - pot.reduce((n, i) => n + ITEMS[i].value / 2, 0)) * times });
        }
        /** As many as there is time for of an afternoon. */
        const pots = (key: string, rank: Rank) => {
          const makes = keyResult(key)!;
          const each = DISHES[makes]?.makes ?? 1;
          return each * Math.max(1, Math.round(6 / probe.ledger.overPot(makes, each, mode === "cook" ? "cooking" : "brewing", rank === "master" ? 14 : 4)));
        };
        const run = async (key: string, who: string[], bought: string[], rank: Rank, seed: number, days: number) => {
          const s = new Sim(f, routes, seed);
          s.buy(home);
          const gather: Step[] = [{ ...day(what), until: mode === "cook" ? 11 : 13 } as Step];
          if (mode === "cook" && what === "fish") gather.push({ ...day("forage"), from: undefined, until: 13 } as Step);
          if (bought.length) {
            gather.unshift({ do: "pickup", at: HOME, goods: [], coins: 500 });
            for (const item of bought) gather.push({ do: "buy", who: wares.get(item)!, goods: [{ item, n: pots(key, rank) / (DISHES[keyResult(key)!]?.makes ?? 1) }] });
          }
          const rest = found[what] ? buyers(probe, home, found[what]!) : [];
          s.work([s.hire(home, gatherer, rank), s.hire(home, calling, rank)], [[...gather, { do: "dropoff", at: HOME, goods: "found" }, { do: mode, at: HOME, recipes: [key], n: pots(key, rank) } as Step, ...sells([...new Set([...who, ...(mode === "cook" ? [] : rest)])].slice(0, 3)), ...back]]);
          await s.days(days);
          return s;
        };
        let best = { key: "", who: [] as string[], bought: [] as string[], made: 0 };
        for (const { key, who, bought } of likely.sort((a, b) => b.worth - a.worth).slice(0, TRIED)) {
          const s = (await run(key, who, bought, "able", 9, 8)).sums;
          const made = s.in - s.out;
          if (!best.key || made > best.made) best = { key, who, bought, made };
        }
        if (!best.key) {
          say(`  ${mode} (${what}): nothing to be made that anyone in town buys`);
          continue;
        }
        for (const rank of ["able", "master"] as Rank[]) tally(b.town!, `${mode}, ${what}: ${keyResult(best.key)}`.slice(0, 39), rank, await tries((seed) => run(best.key, best.who, best.bought, rank, seed, o.days)));
      }
    }
    // A pedlar, with a load for each way: what is worth more at the other end, from two shops to two, as dear as
    // it gets there and as cheap as it goes by the last of it.
    if (wants("trade")) for (const [far, t] of towns) {
      if (far === home) continue;
      await ready(probe, far);
      const clock = probe.people.clock;
      const loads = (from: string, to: string, ids: string[]) => {
        const shops = (list: [string, number][]) => {
          const sum: Record<string, number> = {};
          for (const [who, n] of list) sum[who] = (sum[who] ?? 0) + n;
          return Object.keys(sum).sort((a, b) => sum[b] - sum[a]).slice(0, 2);
        };
        const all = inTown(probe, from).flatMap((a) => openWares(a).flatMap((w) => inTown(probe, to).flatMap((b) => {
          const [buy, sell] = [probe.ledger.market(a, ids, clock), probe.ledger.market(b, ids, clock)];
          let [gain, n, limit] = [0, 0, 0];
          for (; n < 20 && sell.offer(w.item) !== null; n++) {
            const [ask, bid] = [buy.askAt(w, -n), sell.offerAt(w.item, n)!];
            if (bid <= ask) break;
            gain += bid - ask;
            limit = ask;
          }
          return n ? [{ item: w.item, a, b, gain, n, limit }] : [];
        })));
        const from2 = shops(all.map((x) => [x.a, x.gain]));
        const to2 = shops(all.filter((x) => from2.includes(x.a)).map((x) => [x.b, x.gain]));
        const picks = all.filter((x) => from2.includes(x.a) && to2.includes(x.b)).sort((x, y) => y.gain - x.gain).filter((x, i, l) => l.findIndex((y) => y.item === x.item) === i);
        return {
          gain: picks.reduce((n, x) => n + x.gain, 0), items: picks.map((x) => x.item),
          buys: from2.filter((w) => picks.some((x) => x.a === w)).map((who): Step => ({ do: "buy", who, goods: picks.filter((x) => x.a === who).map(({ item, n, limit }) => ({ item, n, limit })) })),
          sells: sells(to2.filter((w) => picks.some((x) => x.b === w))),
        };
      };
      for (const rank of ["able", "seasoned", "master"] as Rank[]) {
        const pedlar = [probe.hire(home, "pedlar", rank)];
        const [out, home2] = [loads(home, far, pedlar), loads(far, home, pedlar)];
        delete probe.people.company.employees[pedlar[0]];
        if (!out.gain && !home2.gain) {
          say(`  trade to ${t.town}, ${rank}: nothing that pays`);
          continue;
        }
        tally(b.town!, `trade to ${t.town}: ${[...out.items.slice(0, 2), ...home2.items.slice(0, 2)].join(" ")}`.slice(0, 39), rank, await tries(async (seed) => {
          const s = new Sim(f, routes, seed);
          s.buy(home);
          s.work([s.hire(home, "pedlar", rank), s.hire(home, "sellsword", rank)], [
            [{ do: "pickup", at: HOME, goods: out.items.map((item) => ({ item, n: "all" })), coins: 400 }, ...out.buys, ...out.sells, { do: "rest", at: { camp: { ...routes.door(far), name: "the road" } } }],
            [...home2.buys, ...home2.sells, ...back],
          ]);
          await s.days(o.days);
          return s;
        }));
      }
    }
  }
  return all;
}

/** What it comes to: each kind of work by the town it does best in, for no work or route should be more than
 *  twice as good as the next. */
export function summary(all: Result[], say: Say): void {
  const sound = all.filter((r) => r.wages > 0);
  say(`\nOn the whole ${mean(sound.map(ratio)).toFixed(2)} times their wages; the aim for well-run people is ${RATIO.join(" to ")}`);
  const groups = (of: Result[], key: (r: Result) => string) => [...new Set(of.map(key))].map((k) => ({ k, mean: mean(of.filter((r) => key(r) === k).map(ratio)) })).sort((a, b) => b.mean - a.mean);
  const kinds = [...new Set(sound.map((r) => r.work.split(/[ ,]/)[0]))].map((k) => {
    const of = sound.filter((r) => r.work.startsWith(k));
    return { k, mean: mean(of.map(ratio)), towns: groups(of, (r) => `${r.town}${r.work.includes("trade") ? r.work.replace(/^trade|:.*/g, "") : ""}`) };
  }).sort((a, b) => b.towns[0].mean - a.towns[0].mean);
  for (const x of kinds) say(`  ${x.k.padEnd(8)} ${x.mean.toFixed(2)} on the whole; best ${x.towns.slice(0, 3).map((t) => `${t.mean.toFixed(2)} ${t.k}`).join(", ")}`);
  for (const { k, mean: m } of groups(sound, (r) => r.rank)) say(`  ${k.padEnd(9)} ${m.toFixed(2)}`);
  kinds.slice(1).forEach((x, i) => {
    if (kinds[i].towns[0].mean > 2 * x.towns[0].mean) say(`WARNING ${kinds[i].k} brings in more than twice what ${x.k} does`);
  });
}

/** Fills every building, three to a schedule (going about it together, or each alone), and measures what a company adds to a save. */
export async function companySize(f: Files, days: number, alone: boolean, say: Say): Promise<void> {
  const routes = new Routes({ maps: f.world.maps, places: f.world.places ?? {} });
  const sim = new Sim(f, routes, 42);
  const callings: CallingId[] = ["forager", "fisher", "woodcutter", "hunter", "sellsword", "pedlar"];
  for (const [home, b] of Object.entries(BUILDINGS)) {
    sim.buy(home);
    while (!routes.work(b.map)) await tick();
    for (let i = 0; i < b.bunks; i += 3) {
      const ids = Array.from({ length: Math.min(3, b.bunks - i) }, (_, k) => sim.hire(home, callings[(i + k) % callings.length], "able"));
      const spot = (w: WorkKind) => ({ ...sim.ledger.goodSpot(w, home), name: "the place of work" });
      sim.work(ids, [[
        { do: "forage", at: spot("forage"), range: 35, from: 6, until: 10 }, { do: "fish", at: spot("fish"), range: 35, until: 13 }, { do: "hunt", at: spot("hunt"), range: 60, until: 16 },
        { do: "dropoff", at: HOME, goods: "found" }, { do: "rest", at: HOME },
      ]], alone);
    }
  }
  const t = Date.now();
  await sim.days(days);
  const { company, kits, strangers, foraged, wild } = sim.people;
  const kb = (x: unknown) => `${(JSON.stringify(x).length / 1024).toFixed(1)} KB`;
  const data = company.toJSON();
  say(`${company.staff().length} people left of ${Object.values(BUILDINGS).reduce((n, b) => n + b.bunks, 0)}, ${Object.keys(company.outings).length} outings, ${days} days (worked out in ${Date.now() - t} ms)`);
  say(`Company ${kb(data)}: ${Object.entries(data).map(([k, v]) => `${k} ${kb(v)}`).join(", ")}`);
  say(`Beside it: kits ${kb(kits)}, people made up ${kb(strangers)}, plants picked ${kb(foraged)}, the wild ${kb(wild)}`);
  if (JSON.stringify(data).length > 60 * 1024) say("WARNING over the 60 KB a company may take");
  for (const fault of misplaced(sim.people)) say(`FAULT ${fault}`);
}
