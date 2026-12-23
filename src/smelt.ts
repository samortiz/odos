// The furnace's rules, with no screen or player in them: what a load would come to by a smelter's level
// (numbers in data/smelting.ts). A load is counted out before anything goes in, so what it will make, how
// long it will take and what it burns are known, and never left to luck. The furnace runs by the game's
// clock (People.furnaces) and its window is workshop.ts.

import { GEMS, METALS, type Metal, ingotId, oreId } from "./data/minerals";
import { FUEL, MADE_OF, SMELTING, STRIKING } from "./data/smelting";
import { madeOf } from "./made";
import { ITEMS, gain, workScale } from "./rpg";

export type Goods = Record<string, number>;
export type FurnaceWork = "smelt" | "melt" | "strike";

/** A load worked out: what goes in, what comes out, and what it takes. */
export interface Firing {
  load: Goods;
  made: Goods;
  /** Coin struck, in copper. */
  coins: number;
  hours: number;
  xp: number;
}

/** A furnace with something in it (People.furnaces, by the fixture's id). */
export interface Furnace extends Omit<Firing, "hours"> {
  start: number;
  end: number;
  /** The player has been told it is done. */
  told?: true;
}

export const METAL_IDS = Object.keys(METALS) as Metal[];
const addTo = (to: Goods, id: string, n: number) => (to[id] = (to[id] ?? 0) + n);
/** Off by a rounding error is not a whole one short. */
const whole = (n: number) => Math.floor(n + 1e-6);

/** The share of an ore's metal a smelter gets out, and of old metal. */
export const oreYield = (level: number) => SMELTING.ore.base + gain(SMELTING.ore.gain, level - 1);
export const scrapYield = (level: number) => SMELTING.scrap.base + gain(SMELTING.scrap.gain, level - 1);

/** Ore it takes for so many ingots. */
export function oreFor(metal: Metal, ingots: number, level: number): number {
  return Math.ceil((ingots * METALS[metal].perIngot) / oreYield(level) - 1e-6);
}

/** Ingots there are in so much ore. */
export function ingotsIn(metal: Metal, ore: number, level: number): number {
  let n = whole((ore * oreYield(level)) / METALS[metal].perIngot);
  while (n > 0 && oreFor(metal, n, level) > ore) n--;
  return n;
}

const worth = (goods: Goods) => Object.entries(goods).reduce((s, [id, n]) => s + ITEMS[id].value * n, 0);

function firing(load: Goods, made: Goods, coins: number, hours: number, level: number): Firing {
  const { base, worth: share, most } = SMELTING.practice;
  return { load, made, coins, hours: hours * workScale("smelting", level), xp: Math.min(most, base + share * (worth(made) + coins)) };
}

/** Ore into so many ingots of each metal. */
export function smeltOre(ingots: Partial<Record<Metal, number>>, level: number): Firing {
  const load: Goods = {};
  const made: Goods = {};
  let hours = 0;
  for (const [m, n] of Object.entries(ingots) as [Metal, number][]) {
    if (n <= 0) continue;
    load[oreId(m)] = oreFor(m, n, level);
    made[ingotId(m)] = n;
    hours += n * SMELTING.hours[m];
  }
  return firing(load, made, 0, hours, level);
}

/** Things melted down together: whole ingots of their metal, what is over as grains where the metal is counted in
 *  grains (less than an ounce or a pound is lost), and their stones. */
export function meltDown(things: Goods, level: number): Firing {
  const made: Goods = {};
  const metal: Partial<Record<Metal, number>> = {};
  let hours = 0;
  for (const [id, n] of Object.entries(things)) {
    const { gems, ...of } = partsOf(id)!;
    let each = 0;
    for (const [m, units] of Object.entries(of) as [Metal, number][]) {
      metal[m] = (metal[m] ?? 0) + units * n;
      each += (units / METALS[m].perIngot) * SMELTING.hours[m] * SMELTING.melt.share;
    }
    for (const g of gems ?? []) addTo(made, g, n);
    hours += Math.max(SMELTING.melt.least, each) * n;
  }
  for (const [m, units] of Object.entries(metal) as [Metal, number][]) {
    const { perIngot } = METALS[m];
    const got = units * scrapYield(level);
    const bars = whole(got / perIngot);
    if (bars) addTo(made, ingotId(m), bars);
    const over = perIngot > 1 ? whole(got - bars * perIngot) : 0;
    if (over) addTo(made, oreId(m), over);
  }
  return firing({ ...things }, made, 0, hours, level);
}

/** So many strikings of coin from each metal. */
export function strikeCoin(strikings: Partial<Record<Metal, number>>, level: number): Firing {
  const load: Goods = {};
  let coins = 0;
  let hours = 0;
  for (const [m, n] of Object.entries(strikings) as [Metal, number][]) {
    const s = STRIKING[m];
    if (!s || n <= 0) continue;
    load[ingotId(m)] = s.ingots * n;
    coins += s.coins * n;
    hours += s.hours * n;
  }
  return firing(load, {}, coins, hours, level);
}

/** The fuel for so many hours out of what there is, or null if it won't last. */
export function fuelFor(hours: number, have: (id: string) => number): Goods | null {
  const burn: Goods = {};
  let left = hours;
  for (const [id, lasts] of Object.entries(FUEL)) {
    const n = Math.min(have(id), Math.ceil(left / lasts - 1e-6));
    if (n <= 0) continue;
    burn[id] = n;
    left -= n * lasts;
  }
  return left > 1e-6 ? null : burn;
}

/** Can it be melted? Nothing a quest needs. */
export const melts = (id: string) => !!partsOf(id) && !ITEMS[id]?.keep;
/** The metal and stones in a thing: as listed, or as its maker put them in (made.ts). */
export const partsOf = (id: string) => MADE_OF[id] ?? madeOf(id);

/** Mistakes in the data, for the map compiler. */
export function checkSmelting(): string[] {
  const out: string[] = [];
  for (const [id, { gems, ...of }] of Object.entries(MADE_OF)) {
    const d = ITEMS[id];
    if (!d) {
      out.push(`smelting: MADE_OF names ${id}, which is no item`);
      continue;
    }
    if (d.keep) out.push(`smelting: ${id} is a quest's, and must not be melted`);
    const metal = (Object.entries(of) as [Metal, number][]).reduce((s, [m, n]) => s + (n * METALS[m].ingot) / METALS[m].perIngot, 0);
    if (metal > d.value / 2) out.push(`smelting: the metal in ${id} is worth ${Math.round(metal)}c, more than half its ${d.value}c`);
    let stones = 0;
    for (const g of gems ?? []) {
      if (!ITEMS[g] || !Object.keys(GEMS).some((k) => g === k || g.startsWith(`${k}_`))) out.push(`smelting: ${id} holds ${g}, which is no gem`);
      else stones += ITEMS[g].value;
    }
    if (metal + stones > d.value * 0.75) out.push(`smelting: what is in ${id} is worth ${Math.round(metal + stones)}c, more than three quarters of its ${d.value}c`);
  }
  for (const id of Object.keys(FUEL)) if (!ITEMS[id]) out.push(`smelting: no item ${id} to burn`);
  for (const [m, s] of Object.entries(STRIKING) as [Metal, NonNullable<(typeof STRIKING)[Metal]>][]) {
    if (s.coins >= s.ingots * METALS[m].ingot) out.push(`smelting: coin struck from ${m} is worth as much as the ${m}`);
  }
  return out;
}
