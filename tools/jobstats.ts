// npm run jobstats (tools/jobstats.mjs): what an hour's play at each trade brings the player, alone and with the crafts that
// use what it gives, by skill level. Worked out with the game's own rules (work.ts, recipes.ts, smelt.ts, gemcut.ts,
// making.ts, enchanting.ts, skirmish.ts), on the maps as they lie (their work data), and sold at the shops' own prices.
//
// A trade is tried in every place it can be had, and a craft with everything it could make there. `low` is the worst of
// those, sold to whoever gives least; `avg` the mean of them, at the mean of what buyers give; `high` the best, sold to
// whoever gives most. What cannot be known from the rules is in ASSUME.

import type { WorldIndex } from "../src/schedule";
import { type Ground, skirmish } from "../src/company/skirmish";
import { ARROW_SPENT } from "../src/data/combat";
import { COMPANY } from "../src/data/company";
import { DEFS } from "../src/data/creatures";
import { DISHES } from "../src/data/dishes";
import { BUFFS } from "../src/data/enchanting";
import { MAKING } from "../src/data/making";
import { METALS, type Metal, ingotId, oreId } from "../src/data/minerals";
import { PLANTS, WOOD } from "../src/data/plants";
import { ROCK_SITE, SLIDES } from "../src/data/rocks";
import { SMELTING } from "../src/data/smelting";
import { TAILORED } from "../src/data/tailoring";
import { WEAPONS } from "../src/data/weapons";
import { DAY_SECONDS } from "../src/daytime";
import type { SheetKey } from "../src/defs";
import { enchant, enchantChance, enchantSecs, goTogether } from "../src/enchanting";
import { givesOf } from "../src/enchantment";
import { Fished } from "../src/fished";
import { partsOf, plantLoads } from "../src/forage";
import { cutOdds, cutSecs, roughOf } from "../src/gemcut";
import type { Vec2 } from "../src/iso";
import { MAX_SCHOOL } from "../src/magic";
import { type MakingCraft, type Plan, type Quality, cutOf, formOf, formsOf, madeId, madeSpec, needsOf, stuffOf, vesselOf } from "../src/made";
import { makeChance, makeSecs, qualityShares } from "../src/making";
import { mulberry32 } from "../src/noise";
import { POTION_RECIPES } from "../src/potions";
import { craft, dishKey, goesIn, mix, potFor, potionKey } from "../src/recipes";
import { type Rock, Rocks } from "../src/rocks";
import { Hero, ITEMS, type SkillId, TREE_LOADS, fishLand, pickFish, strikeWindow } from "../src/rpg";
import { METAL_IDS, ingotsIn, smeltOre } from "../src/smelt";
import { biteSecs, butcher, chopSecs, cutWood, dressSecs, gather, gatherSecs, landFish, mineRock, mineSecs, regrowHours, skin } from "../src/work";
import { WorkMap, type WorkData, type WorkSpawn } from "../src/workdata";
import { respawnHours } from "../src/wilds";
import { offersFor, trades } from "./trades";

export const ASSUME = {
  /** Seconds of play each figure is for, and the game's hour it begins at. */
  secs: 3600,
  from: 7,
  /** The way between two places is this many times the straight line. */
  detour: 1.2,
  /** Metres to walk on to fresh ground once a place has nothing left. */
  onward: 160,
  /** Seconds the player takes over a pot, a load of the furnace, or having a garment made up. */
  handling: 5,
  /** How early in its window a bite is struck (0 to 1: fishLand). */
  quick: 0.5,
  /** Fights: each piece of gear is the best a shop sells for this many copper for each level. */
  gear: 100,
  /** Pots a recipe must be good for in the hour to count as something one could live by. */
  pots: 5,
  /** Fights tried for each band of foes. */
  fights: 24,
};
const HOUR = DAY_SECONDS / 24;

export interface MapIn { id: string; name: string; origin?: [number, number]; interior?: boolean; propAssets: string[]; props: number[]; named?: { prop: number }[] }
export interface JobInput {
  world: WorldIndex;
  maps: MapIn[];
  work: WorkData[];
  /** The props that are small (decor), by name. */
  small: string[];
  explorer: { animations: Record<string, { frames: unknown[]; fps: number }>; move_speed_world_units_per_s: { run: number } };
}
export interface JobOptions { levels: number[]; only: string; brief: boolean; tries: number; opinion: number; trading: number }

type Goods = Record<string, number>;
/** One way to spend the time: where, or what is made, what there is to sell for it (on average), and what it took. */
interface Way {
  label: string;
  goods: Goods;
  /** Coin come by, less what was spent, in copper. */
  coins: number;
  secs: number;
  /** Seconds the furnace burns, while other work goes on. */
  furnace?: number;
}
/** `none`: why there may be no way at all, if not for want of anything to be had. */
interface Job { name: string; none?: string; ways: (level: number) => Way[] }

const add = (to: Goods, id: string, n: number) => {
  const left = (to[id] ?? 0) + n;
  if (left > 1e-9) to[id] = left;
  else delete to[id];
};
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

/** The report: what it is, and a table for each level. */
export function jobStats(f: JobInput, o: JobOptions): { head: string[]; tables: string[][] } {
  const run = f.explorer.move_speed_world_units_per_s.run;
  const walk = (m: number) => (m * ASSUME.detour) / run;
  const small = new Set(f.small);
  const nameOf = new Map(f.maps.map((m) => [m.id, m.name]));
  const fields = f.work.filter((w) => !w.id.startsWith("int_")).map((w) => new WorkMap(w));

  // ---------------------------------------------------------------- prices

  const { sells } = trades(o.opinion, o.trading);
  /** What an item costs at the cheapest shop that sells it to anyone (Infinity: none does). */
  const asks = new Map<string, number>();
  for (const [id, deals] of sells) {
    const open = deals.filter((d) => !d.gated);
    if (open.length) asks.set(id, Math.min(...open.map((d) => d.unit)));
  }
  const cost = (id: string) => asks.get(id) ?? Infinity;
  type Mode = "low" | "avg" | "high";
  const quotes = new Map<string, Record<Mode, { each: number; who: string }>>();
  /** What buyers give for each of so many an hour of play, sold a day of the game's worth at a time. */
  const quote = (id: string, hourly: number) => {
    const load = Math.max(1, Math.round((hourly * DAY_SECONDS) / 3600));
    const key = `${id}|${load}`;
    let q = quotes.get(key);
    if (!q) {
      const l = offersFor(id, load, o.opinion, o.trading);
      const none = { each: 0, who: "nobody" };
      quotes.set(key, (q = { low: l[0] ?? none, avg: { each: mean(l.map((x) => x.each)), who: "" }, high: l.at(-1) ?? none }));
    }
    return q;
  };
  const best = (id: string) => quote(id, 1).high.each;
  const spanOf = (w: Way) => Math.max(w.secs, w.furnace ?? 0);
  const hourly = (w: Way, n: number) => (n * 3600) / spanOf(w);
  const pays = (w: Way, mode: Mode) => hourly(w, w.coins) + Object.entries(w.goods).reduce((s, [id, n]) => s + hourly(w, n) * quote(id, hourly(w, n))[mode].each, 0);
  const count = (w: Way) => hourly(w, Object.values(w.goods).reduce((s, n) => s + n, 0));

  // ---------------------------------------------------------------- work in the field

  /** An hour somewhere, a few times over (o.tries): `step` does the next thing, from the seconds gone by, and says how long it took
   *  (null: nothing left, so on to fresh ground). */
  const spend = (label: string, begin: (rng: () => number, got: Way) => (secs: number) => number | null): Way | null => {
    const way: Way = { label, goods: {}, coins: 0, secs: 0 };
    // (Somewhere soon worked out is gone over as often as it takes to fill the time.)
    for (let t = 0; t < o.tries || way.secs < o.tries * ASSUME.secs; t++) {
      const step = begin(mulberry32(100 + t * 77), way);
      let secs = 0;
      while (secs < ASSUME.secs) {
        const took = step(secs);
        if (took === null) {
          secs += walk(ASSUME.onward);
          break;
        }
        secs += took;
      }
      way.secs += secs;
    }
    return Object.keys(way.goods).length || way.coins ? way : null;
  };
  const clockAt = (secs: number) => ASSUME.from + secs / HOUR;
  const once = <T>(make: (level: number) => T) => {
    const kept = new Map<number, T>();
    return (level: number) => {
      if (!kept.has(level)) kept.set(level, make(level));
      return kept.get(level)!;
    };
  };
  const some = (l: (Way | null)[]) => l.filter((w): w is Way => !!w);
  const haul = (way: Way, goods: [string, number][]) => goods.forEach(([id, n]) => add(way.goods, id, n));

  const fishing = once((level) => some(fields.flatMap((m) => {
    const waters = [...new Set(m.fishing.map((w) => w.spot.names[0]))];
    return waters.map((water) => spend(`${nameOf.get(m.data.id)}, ${water}`, (rng, way) => {
      const spots = m.fishing.filter((w) => w.spot.names[0] === water);
      const fished = new Fished();
      let at = spots[Math.floor(rng() * spots.length)];
      return (secs) => {
        let clock = clockAt(secs);
        let took = 0;
        if (fished.left(at.cast, clock) < 0.5) {
          const next = spots.filter((s) => fished.left(s.cast, clock) >= 0.5).sort((a, b) => dist(a.stand, at.stand) - dist(b.stand, at.stand))[0];
          if (!next) return null;
          took += walk(dist(next.stand, at.stand));
          at = next;
          clock = clockAt(secs + took);
        }
        const spot = { ...at.spot, pressure: fished.pressure(at.cast, clock) };
        took += biteSecs(level, spot, rng);
        // As Trades.updateCast has it: a grab, or a nibble, after which some leave and another comes.
        for (;;) {
          const fish = pickFish(level, rng(), spot, clock % 24);
          if (rng() >= fish.ways.grab) {
            const [lo, hi] = fish.ways.nibble;
            took += lo + rng() * (hi - lo);
            if (rng() < fish.ways.leaves) {
              took += 2 + rng() * 4;
              continue;
            }
          }
          took += strikeWindow(level) * (1 - ASSUME.quick);
          clock = clockAt(secs + took);
          if (rng() < fishLand(level, ASSUME.quick)) {
            add(way.goods, landFish(fish, level, spot, rng).id, 1);
            fished.caught(at.cast, clock);
          }
          fished.spend(at.cast, clock, rng);
          return took;
        }
      };
    }));
  })));

  const foraging = once((level) => {
    /** What a gathering from each plant is worth in each hour of the day. */
    const worth = Object.fromEntries(Object.keys(PLANTS).map((name) => [name, Array.from({ length: 24 }, (_, hour) => {
      const parts = partsOf(PLANTS[name], level, hour + 0.5);
      const all = parts.reduce((s, p) => s + p.w, 0);
      return all ? parts.reduce((s, p) => s + p.w * best(p.part.item), 0) / all : 0;
    })]));
    return some(fields.map((m) => spend(nameOf.get(m.data.id)!, (rng, way) => {
      const plants = m.plants.filter((p) => PLANTS[p.name]).map((p) => {
        const loads = small.has(p.name) ? 1 : plantLoads(PLANTS[p.name]);
        return { ...p, x: p.at.x, y: p.at.y, worth: worth[p.name].map((v) => v * loads), secs: gatherSecs(small.has(p.name), level) * loads, back: 0 };
      });
      let at = plants[Math.floor(rng() * plants.length)]?.at;
      return (secs) => {
        const clock = clockAt(secs);
        const hour = Math.floor(clock % 24);
        let next: (typeof plants)[number] | null = null;
        let most = 0;
        for (const p of plants) {
          if (p.back > clock) continue;
          const v = p.worth[hour] / (walk(Math.sqrt((p.x - at.x) ** 2 + (p.y - at.y) ** 2)) + p.secs);
          if (v > most) [next, most] = [p, v];
        }
        if (!next) return null;
        const def = PLANTS[next.name];
        const tiny = small.has(next.name);
        let took = walk(dist(next.at, at));
        for (let k = tiny ? 1 : plantLoads(def); k > 0; k--) {
          took += gatherSecs(tiny, level);
          const got = gather(def, level, clockAt(secs + took) % 24, rng);
          if (!got) break;
          haul(way, got.goods);
        }
        next.back = clockAt(secs + took) + regrowHours(def, tiny, rng);
        at = next.at;
        return took;
      };
    })));
  });

  /** From one to the nearest of the rest, till all are done. */
  const round = <T extends { at: Vec2 }>(list: T[], rng: () => number, work: (x: T) => number) => {
    const left = [...list];
    let at = left[Math.floor(rng() * left.length)]?.at;
    return () => {
      if (!left.length) return null;
      let k = 0;
      for (let i = 1; i < left.length; i++) if (dist(left[i].at, at) < dist(left[k].at, at)) k = i;
      const [x] = left.splice(k, 1);
      const took = walk(dist(x.at, at));
      at = x.at;
      return took + work(x);
    };
  };

  const woodcutting = once((level) => some(fields.map((m) => spend(nameOf.get(m.data.id)!, (rng, way) => round(m.plants.filter((p) => WOOD[p.name]), rng, (tree) => {
    for (let k = 0; k < TREE_LOADS; k++) haul(way, cutWood(tree.name, level, rng).goods);
    return TREE_LOADS * chopSecs(level);
  })))));

  const struck = new Map<string, [string, number][]>();
  /** What a strike at a rock gives on average, over so many that a great diamond is no matter of luck. */
  const strike = (rock: Rock, level: number) => {
    const key = `${rock.kind}/${rock.rich}/${level}`;
    let got = struck.get(key);
    if (!got) {
      const rng = mulberry32(21);
      const sum: Goods = {};
      const tries = 20000;
      for (let i = 0; i < tries; i++) for (const [id, n] of mineRock(rock, level, rng).goods) add(sum, id, n / tries);
      struck.set(key, (got = Object.entries(sum)));
    }
    return got;
  };
  const mining = once((level) => some(f.maps.filter((m) => !m.interior && m.origin).map((m) => {
    const named = new Set((m.named ?? []).map((n) => n.prop));
    const sites: { index: number; at: Vec2 }[] = [];
    for (let i = 0; i < m.props.length; i += 4) {
      if (m.propAssets[m.props[i]] === ROCK_SITE && !named.has(i / 4)) sites.push({ index: i / 4, at: { x: m.props[i + 2] + m.origin![0], y: m.props[i + 3] + m.origin![1] } });
    }
    return sites.length ? spend(m.name, (rng, way) => {
      const rocks = new Rocks(Math.floor(rng() * 1e9));
      return round(sites, rng, (s) => {
        const rock = rocks.at(m.id, s.index, s.at.x, s.at.y, SLIDES.hour + 1);
        for (const [id, n] of strike(rock, level)) add(way.goods, id, n * rock.strikes);
        return rock.strikes * mineSecs(level);
      });
    }) : null;
  })));

  // ---------------------------------------------------------------- fights

  const paces: Ground["paces"] = Object.assign({}, ...f.work.map((w) => w.paces));
  const ground: Ground = {
    run, paces, gap: 10,
    clip: (state) => {
      const a = f.explorer.animations[`${state}_s`];
      return a ? a.frames.length / (a.fps * (DEFS.explorer.animSpeed[state] ?? 1)) : 1;
    },
  };
  /** The player at a level in everything, in the best gear shops sell for the money (ASSUME.gear). */
  const heroOf = (level: number, bow: boolean) => {
    const h = new Hero();
    h.level = level;
    for (const s of Object.keys(h.skills) as SkillId[]) h.skills[s] = { level, xp: 0 };
    h.worn = {};
    for (const [id, price] of asks) {
      const d = ITEMS[id];
      if (!d.slot || price > ASSUME.gear * level) continue;
      if (d.slot === "main" && (!d.weapon || (bow ? d.weapon !== "bow" : d.weapon === "bow" || WEAPONS[d.weapon].twoHanded))) continue;
      if (bow && d.slot === "off") continue;
      if (Hero.gearScore(id) > Hero.gearScore(h.worn[d.slot])) h.worn[d.slot] = id;
    }
    if (bow) h.arrows[0] = { id: "arrows", qty: 200 };
    return h;
  };
  /** Copper to mend a point of health with the cheapest food there is. */
  const mending = Math.min(...[...asks].filter(([id]) => ITEMS[id].heal && !ITEMS[id].draught).map(([id, c]) => c / ITEMS[id].heal!));

  const isGame = (k: SheetKey) => DEFS[k].animal?.temperament === "skittish";
  /** An hour after the creatures of some sorts, band by band. Those that would run are shot at, as the company's hunters
   *  do it (COMPANY.hunt); the rest are fought, unless they win too often. `dress`: their carcasses are cut up and skinned. */
  const killing = (wanted: (k: SheetKey) => boolean, dress: boolean) => once((level) => {
    const sword = heroOf(level, false);
    const bow = heroOf(level, true);
    const tried = new Map<string, { won: number; secs: number; lost: number }>();
    const fight = (kinds: SheetKey[]) => {
      const key = [...kinds].sort().join();
      let r = tried.get(key);
      if (!r) {
        const rng = mulberry32(9);
        const outs = Array.from({ length: ASSUME.fights }, () => skirmish([{ id: "player", kit: sword, hp: sword.maxHp, stands: true }], kinds.map((kind) => ({ kind, hp: DEFS[kind].maxHp })), false, ground, [], rng));
        const won = outs.filter((x) => x.end === "won" && x.us[0].hp > 0);
        tried.set(key, (r = { won: won.length / outs.length, secs: mean(won.map((x) => x.secs)), lost: mean(won.map((x) => sword.maxHp - x.us[0].hp)) }));
      }
      return r;
    };
    return some(fields.map((m) => {
      const bands = new Map<string, WorkSpawn[]>();
      for (const s of m.spawns) {
        if (s.after || !DEFS[s.kind as SheetKey] || DEFS[s.kind as SheetKey].animal?.kept) continue;
        const key = s.pack ?? `#${s.group}`;
        bands.set(key, [...(bands.get(key) ?? []), s]);
      }
      const list = [...bands.values()].map((spawns) => ({ at: { x: spawns[0].at[0], y: spawns[0].at[1] }, kinds: spawns.flatMap((s) => new Array<SheetKey>(s.count).fill(s.kind as SheetKey)) }))
        .filter((b) => b.kinds.some(wanted) && (b.kinds.every(isGame) || fight(b.kinds.filter((k) => !isGame(k))).won >= COMPANY.danger.outmatched));
      if (!list.length) return null;
      return spend(nameOf.get(m.data.id)!, (rng, way) => {
        /** When each of a band is there again. */
        const back = list.map((b) => b.kinds.map(() => 0));
        let at = list[Math.floor(rng() * list.length)].at;
        return (secs) => {
          const clock = clockAt(secs);
          const open = list.map((b, i) => ({ b, i, there: b.kinds.map((_, k) => k).filter((k) => back[i][k] <= clock) })).filter((x) => x.there.length)
            .sort((p, q) => dist(p.b.at, at) - dist(q.b.at, at))[0];
          if (!open) return null;
          const { b, i, there } = open;
          let took = walk(dist(b.at, at)) + (dress ? COMPANY.hunt.search : 0);
          at = b.at;
          const foes = there.filter((k) => !isGame(b.kinds[k]));
          const killed: number[] = [];
          if (foes.length) {
            const r = fight(foes.map((k) => b.kinds[k]));
            took += r.secs;
            way.coins -= r.lost * mending;
            killed.push(...foes);
          } else {
            const k = there[0];
            const [lo, hi] = bow.damage;
            const odds = Math.min(0.95, COMPANY.hunt.shot + COMPANY.hunt.level * (level - 1)) * Math.min(1, (lo + hi) / DEFS[b.kinds[k]].maxHp);
            way.coins -= ARROW_SPENT * cost("arrows");
            took += 1;
            // The rest run, and are a while settling.
            for (const x of there) back[i][x] = clockAt(secs + took) + COMPANY.hunt.bolts;
            if (rng() < odds) killed.push(k);
          }
          for (const k of killed) {
            const kind = b.kinds[k];
            const { loot, carcass } = DEFS[kind];
            back[i][k] = clockAt(secs + took) + respawnHours(kind);
            if (loot?.coins) way.coins += mean(loot.coins);
            // By the odds, not by luck: a rare thing would be the whole of the figure.
            for (const [id, p] of loot?.items ?? []) add(way.goods, id, p);
            if (!dress) continue;
            if (carcass?.meat) {
              haul(way, butcher(carcass.meat, level, rng).goods);
              took += dressSecs("butchery", level);
            }
            if (carcass?.hide) {
              haul(way, skin(carcass.hide, level, rng).goods);
              took += dressSecs("skinning", level);
            }
          }
          return took;
        };
      });
    }));
  });
  const hunting = killing((k) => !!DEFS[k].carcass, true);
  const raiders = killing((k) => /goblin|brigand/.test(k), false);
  const spiders = killing((k) => /spider/.test(k), false);

  // ---------------------------------------------------------------- crafts

  const takes = new Map<string, Set<string>>();
  /** The things that might go in a recipe's pot (goesIn), kept. */
  const takenBy = (key: string) => {
    let ids = takes.get(key);
    if (!ids) takes.set(key, (ids = new Set(Object.keys(ITEMS).filter((id) => goesIn(key, id)))));
    return ids;
  };
  /** Each way, with one recipe made of what it gave for as long as that lasts. Up to half of a dish may come from a shop. */
  const pots = (from: (level: number) => Way[], mode: "cook" | "brew") => once((level) => {
    const out: Way[] = [];
    const keys = mode === "cook" ? Object.keys(DISHES).map(dishKey) : POTION_RECIPES.map((r) => potionKey(r.id));
    const rng = mulberry32(5);
    for (const w of from(level)) {
      const own = Object.keys(w.goods);
      for (const key of keys) {
        const goods = { ...w.goods };
        let { coins, secs } = w;
        let made = 0;
        let item = "";
        // A few pots of different things, each as often as they last.
        for (let k = 0; k < 6; k++) {
          const have = new Map(Object.entries(goods).filter(([id, n]) => n >= 1 && takenBy(key).has(id)).map(([id, n]) => [id, Math.floor(n)]));
          if (!have.size) break;
          if (mode === "cook") for (const id of takenBy(key)) if (asks.has(id) && !have.has(id)) have.set(id, 99);
          const pot = potFor(key, have, own).items;
          if (!pot || pot.filter((id) => goods[id] >= 1).length * 2 < pot.length) break;
          const each = new Map<string, number>();
          for (const id of pot) each.set(id, (each.get(id) ?? 0) + 1);
          const times = Math.min(...[...each].filter(([id]) => goods[id] >= 1).map(([id, n]) => Math.floor(goods[id] / n)));
          if (times < 1) break;
          const res = mix(mode, pot);
          if (!res.ok) break;
          item ||= res.item;
          for (const [id, n] of each) {
            if (goods[id] >= 1) add(goods, id, -n * times);
            else coins -= n * times * cost(id);
          }
          const tries = Math.min(times, 40);
          for (let i = 0; i < tries; i++) {
            const got = craft(pot, res, level, rng);
            add(goods, got.item, (got.qty * times) / tries);
            if (got.saved && w.goods[got.saved]) add(goods, got.saved, times / tries);
          }
          secs += times * ASSUME.handling;
          made += times;
        }
        if ((made * 3600) / w.secs >= ASSUME.pots) out.push({ label: `${w.label}: ${ITEMS[item].name}`, goods, coins, secs });
      }
    }
    return out;
  });

  /** Each way, with all its cloth made up into one garment. */
  const tailored = (from: (level: number) => Way[]) => once((level) => from(level).flatMap((w) => TAILORED.flatMap(({ item, cloth: [cloth, qty], fee }) => {
    const n = Math.floor((w.goods[cloth] ?? 0) / qty);
    if (!n) return [];
    const goods = { ...w.goods };
    add(goods, cloth, -n * qty);
    add(goods, item, n);
    return [{ label: `${w.label}: ${ITEMS[item].name}`, goods, coins: w.coins - n * fee, secs: w.secs + n * ASSUME.handling }];
  })));

  /** The ore smelted over bought charcoal while other work goes on: what pays best for the furnace's time first, for as long
   *  as there is time, and the rest sold as it is. */
  const smelted = (from: (level: number) => Way[]) => once((level) => from(level).map((w) => {
    const ingots: Partial<Record<Metal, number>> = {};
    const hours = (m: Metal, n: number) => smeltOre({ [m]: n }, level).hours;
    const gain = (m: Metal) => (quote(ingotId(m), 60).avg.each * ingotsIn(m, 1000 * METALS[m].perIngot, level) / 1000 - quote(oreId(m), 60).avg.each * METALS[m].perIngot) / hours(m, 1);
    let left = w.secs / HOUR;
    for (const m of [...METAL_IDS].sort((a, b) => gain(b) - gain(a))) {
      ingots[m] = Math.min(ingotsIn(m, w.goods[oreId(m)] ?? 0, level), Math.floor(left / hours(m, 1)));
      left -= hours(m, ingots[m]!);
    }
    const fire = smeltOre(ingots, level);
    const goods = { ...w.goods };
    for (const [id, n] of Object.entries(fire.load)) add(goods, id, -n);
    for (const [id, n] of Object.entries(fire.made)) add(goods, id, n);
    const loads = Object.values(fire.made).reduce((s, n) => s + n, 0) / SMELTING.load;
    return { ...w, goods, coins: w.coins - fire.hours * cost("charcoal"), secs: w.secs + loads * ASSUME.handling, furnace: fire.hours * HOUR };
  }));

  const gemsCut = (from: (level: number) => Way[]) => once((level) => from(level).map((w) => {
    const goods = { ...w.goods };
    let { secs } = w;
    for (const [id, n] of Object.entries(w.goods)) {
      const rough = roughOf(id);
      if (!rough) continue;
      add(goods, id, -n);
      for (const x of cutOdds(rough, level)) if (x.item) add(goods, x.item, n * x.p);
      secs += n * cutSecs(level);
    }
    return { ...w, goods, secs };
  }));

  /** Each way, with one thing made of what there is for as long as its first need lasts (what else it wants may be bought).
   *  `gems`: set with the commonest cut stone there is, while those last. `magic`: and enchanted. */
  const crafted = (from: (level: number) => Way[], kind: MakingCraft, gems = false, magic = false) => once((level) => {
    const plans = Object.entries(formsOf(kind)).flatMap(([form, d]) => d.stuffs.map((stuff) => ({ form, stuff })));
    return from(level).flatMap((w) => plans.flatMap(({ form, stuff }): Way[] => {
      const goods = { ...w.goods };
      let { coins, secs } = w;
      const d = formOf(form)!;
      const needs = needsOf({ form, stuff });
      const first = kind === "smithing" ? stuffOf(stuff)!.ingot! : Object.keys(needs).find((id) => goods[id]);
      if (!first || !goods[first]) return [];
      let made = 0;
      const batch = (plan: Plan, most: number): number => {
        const chance = makeChance(plan, level);
        const { loss } = MAKING;
        // What a try uses up on average: all of it, or a part when it fails (making.ts).
        const spent = Object.entries(needs).map(([id, n]): [string, number] => {
          const metal = id.endsWith("_ingot");
          const wood = ["sound_timber", "yew_stave", "firewood"].includes(id);
          const lost = metal ? n * mean(loss.metal) : wood ? Math.max(1, n * mean(loss.wood)) : d.batch ? n : 0;
          return [id, n * chance + lost * (1 - chance)];
        });
        const tries = Math.min(most / chance, goods[first] ? goods[first] / spent.find(([id]) => id === first)![1] : 0);
        if (tries * chance < 0.05) return 0;
        const bill = spent.reduce((s, [id, n]) => s + Math.max(0, n * tries - (goods[id] ?? 0)) * (n * tries > (goods[id] ?? 0) + 1e-9 ? cost(id) : 0), 0);
        if (!Number.isFinite(bill)) return 0;
        coins -= bill;
        for (const [id, n] of spent) add(goods, id, -Math.min(goods[id] ?? 0, n * tries));
        for (const g of plan.gems) add(goods, g, -Math.min(goods[g] ?? 0, tries * (chance + (1 - chance) * loss.gem)));
        secs += tries * makeSecs(plan, level);
        const done = tries * chance;
        made += done;
        if (d.batch) add(goods, d.batch.item, tries * d.batch.qty * (chance + (1 - chance) * loss.batch));
        else {
          for (const [quality, share] of Object.entries(qualityShares(chance)) as [Quality, number][]) {
            if (share > 0) lay(madeId({ ...plan, quality, enchantable: true }), done * share, plan.gems);
          }
        }
        return done;
      };
      /** Lays the likeliest buff on so many of a thing, or none. */
      const lay = (id: string, n: number, stones: string[]) => {
        if (!magic) return add(goods, id, n);
        const spec = madeSpec(id)!;
        const who = { level, school: () => Math.min(MAX_SCHOOL, level) };
        const buff = Object.keys(BUFFS).filter((b) => goTogether([b]) && givesOf({ id: b, strength: 100 }, vesselOf(form)))
          .map((b) => ({ b, chance: enchantChance(spec, [b], who).chance })).sort((a, b) => b.chance - a.chance)[0];
        if (!buff) return add(goods, id, n);
        const rng = mulberry32(3 + stones.length);
        const tries = 20;
        for (let i = 0; i < tries; i++) add(goods, madeId({ ...spec, enchantable: false, magic: enchant(spec, [buff.b], who, rng).magic }), n / tries);
        secs += n * enchantSecs();
      };
      if (gems && d.gems) {
        const [stone, n] = Object.entries(goods).filter(([id]) => cutOf(id)).sort((a, b) => b[1] - a[1])[0] ?? [];
        if (stone && n! >= d.gems) batch({ form, stuff, gems: new Array<string>(d.gems).fill(stone) }, n! / d.gems);
      }
      batch({ form, stuff, gems: [] }, Infinity);
      if (made * 3600 < w.secs) return [];
      return [{ ...w, label: `${w.label}: ${kind === "smithing" ? `${stuffOf(stuff)!.name} ` : ""}${d.name}`, goods, coins, secs }];
    }));
  });

  // ---------------------------------------------------------------- the report

  const metal = smelted(mining);
  const both = gemsCut(metal);
  const tooStrong = `every band would beat someone alone at this level more than ${Math.round(100 * (1 - COMPANY.danger.outmatched))}% of the time`;
  const jobs: Job[] = [
    { name: "Fishing", ways: fishing },
    { name: "Fishing + cooking", ways: pots(fishing, "cook") },
    { name: "Foraging", ways: foraging },
    { name: "Foraging + brewing", ways: pots(foraging, "brew") },
    { name: "Foraging + cooking", ways: pots(foraging, "cook") },
    { name: "Foraging + making clothes", ways: tailored(foraging) },
    { name: "Hunting (butcher + skin)", ways: hunting },
    { name: "Hunting + cooking", ways: pots(hunting, "cook") },
    { name: "Killing goblins + brigands", ways: raiders, none: tooStrong },
    { name: "Killing spiders", ways: spiders, none: tooStrong },
    { name: "Killing spiders + making clothes", ways: tailored(spiders), none: tooStrong },
    { name: "Woodcutting", ways: woodcutting },
    { name: "Woodcutting + bowyery", ways: crafted(woodcutting, "bowyery") },
    { name: "Mining", ways: mining },
    { name: "Mining + smelting", ways: metal },
    { name: "Mining + gem cutting", ways: gemsCut(mining) },
    { name: "Mining + smelting + gem cutting", ways: both },
    { name: "Mining + smelting + smithing", ways: crafted(metal, "smithing") },
    { name: "Mining + smelting + gem cutting + smithing", ways: crafted(both, "smithing", true) },
    { name: "Mining + smelting + gem cutting + smithing + enchanting", ways: crafted(both, "smithing", true, true) },
  ].filter((j) => j.name.toLowerCase().includes(o.only.toLowerCase()));

  /** What a way sells, dearest in all first, and to whom: "Perch-Edwin". */
  const combo = (w: Way, mode: "low" | "high") => {
    const list = Object.entries(w.goods).map(([id, n]) => ({ id, n: hourly(w, n), q: quote(id, hourly(w, n))[mode] })).sort((a, b) => b.n * b.q.each - a.n * a.q.each);
    const sold = new Map<string, { n: number; worth: number }>();
    for (const x of list) {
      if (!x.q.each) continue;
      const key = `${ITEMS[x.id].name}-${x.q.who}`;
      const s = sold.get(key) ?? { n: 0, worth: 0 };
      sold.set(key, { n: s.n + x.n, worth: s.worth + x.n * x.q.each });
    }
    const text = [...sold].slice(0, 3).map(([k, s]) => `${k} (${s.n < 9.95 ? s.n.toFixed(1) : Math.round(s.n)} at ${Math.round(s.worth / s.n)}c)`);
    const c = Math.round(hourly(w, w.coins));
    return `${w.label}: ${[...text, sold.size > 3 ? `${sold.size - 3} more` : "", c ? `${c > 0 ? "coin" : "costs"} ${Math.abs(c)}c` : ""].filter(Boolean).join(", ") || "nothing anyone buys"}`;
  };

  if (!jobs.length) return { head: [`No trade here has "${o.only}" in its name`], tables: [] };
  const wide = Math.max(...jobs.map((j) => j.name.length), 10) + 2;
  const head = [
    `What an hour of play (${ASSUME.secs / DAY_SECONDS} days of the game) brings, in copper, with every skill it takes at the level given`,
    "low: the worst place or thing to make, sold to whoever gives least; high: the best, to whoever gives most; avg: the mean of all",
    "Walking between things is counted; going to town to sell is not. Things are sold a day's worth at a time",
  ];
  const tables = o.levels.map((level) => {
    const out = ["", `====== Level ${level} ======`, `  ${"".padEnd(wide)}${["items/h", "low", "avg", "high"].map((h) => h.padStart(9)).join("")}`];
    const rows = jobs.map((j) => {
      const ways = j.ways(level);
      const by = (mode: "low" | "high") => ways.map((w) => ({ w, v: pays(w, mode) })).reduce((a, b) => ((mode === "low" ? b.v < a.v : b.v > a.v) ? b : a));
      return { j, ways, ...(ways.length ? { items: mean(ways.map(count)), low: by("low"), avg: mean(ways.map((w) => pays(w, "avg"))), high: by("high") } : {}) };
    });
    for (const r of rows) {
      if (!r.low || !r.high) {
        out.push(`  ${r.j.name.padEnd(wide)}  ${r.j.none ?? "nothing to be had by it at this level"}`);
        continue;
      }
      out.push(`  ${r.j.name.padEnd(wide)}${[r.items!, r.low.v, r.avg!, r.high.v].map((n) => String(Math.round(n)).padStart(9)).join("")}`);
      if (!o.brief) out.push(`      low   ${combo(r.low.w, "low")}`, `      high  ${combo(r.high.w, "high")}`);
    }
    return out;
  });
  return { head, tables };
}
