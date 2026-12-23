// Foraging: what can be gathered from the plants on a map, and the rules for gathering it.
//
// Every traveller can forage (the skill starts at level 1); lessons from people who know plants
// raise it (the `boost` effect in a conversation). Clicking a plant walks there and gathers under
// a progress bar (trades.ts, the "forage" work). What a plant gives is by its landscape prop name
// (PLANTS): its parts, each found from a skill level, some only at certain hours.
//
// - Small plants (decoration props: flowers, herbs, toadstools) give one gathering and are gone;
//   they grow back after a day or two of game time. They are baked into the ground like other
//   decoration, and left out of it while gathered (Terrain.hidden, Trades.regrowing).
// - Larger ones (shrubs, trees, dead wood) give a few gatherings (`loads`) and are then picked
//   over until they bear again (`regrow`).
// What has been picked, and when it grows back, is kept per map in People.foraged (talk.ts).
//
// The goods are items like any other (FORAGE_ITEMS, merged into ITEMS in rpg.ts): sold to people
// who want them, and meant for potions. Their text says what folk use them for.

import { PLANTS } from "./data/plants";

/** One part a plant gives: from a skill level (default 1), how often next to the plant's other
 *  parts (a weight), and in some cases only in some hours ([from, to), may run past midnight). */
export interface Part {
  item: string;
  w: number;
  min?: number;
  hours?: [number, number];
}

export interface PlantDef {
  parts: Part[];
  /** Gatherings before it is picked over (larger plants only; a small plant gives one). */
  loads?: number;
  /** Game hours until it grows back (a small plant) or bears again (picked over). */
  regrow?: number;
}

/** Seconds for one gathering at level 1: a small plant, a shrub, a tree or a log. */
export const FORAGE_TIME = { small: 2.5, large: 4 };
/** Game hours a small plant takes to grow back, at least and at most. */
export const SMALL_REGROW: [number, number] = [24, 48];
/** Gatherings a larger plant gives, and hours until it bears again, unless it says. */
const LARGE_LOADS = 3;
const LARGE_REGROW = 36;

export function plantLoads(p: PlantDef): number {
  return p.loads ?? LARGE_LOADS;
}
export function plantRegrow(p: PlantDef): number {
  return p.regrow ?? LARGE_REGROW;
}

/** Chance a gathering is spoiled (crushed, torn, dropped in the mud): less with practice. */
export function forageSpoil(level: number): number {
  return Math.max(0.03, 0.3 - 0.02 * (level - 1));
}
/** Chance a gathering comes to two. */
export function forageDouble(level: number): number {
  return Math.min(0.5, 0.02 * level);
}

/** Is an hour within [from, to)? The span may run past midnight ([21, 4]). */
function inHours(hour: number, [from, to]: [number, number]): boolean {
  return from <= to ? hour >= from && hour < to : hour >= from || hour < to;
}

/** The parts a plant gives at a level and an hour, with their weights: a part grows likelier as
 *  the skill passes it (the rarer finds come with practice), and the commonest fade a little. */
export function partsOf(p: PlantDef, level: number, hour: number): { part: Part; w: number }[] {
  return p.parts
    .filter((q) => (q.min ?? 1) <= level && (!q.hours || inHours(hour, q.hours)))
    .map((q) => {
      const past = level - (q.min ?? 1);
      const w = (q.min ?? 1) > 1 ? q.w * Math.min(2, 1 + 0.05 * past) : q.w * Math.max(0.5, 0.97 ** past);
      return { part: q, w };
    });
}

/** A part for a gathering, given a roll in [0, 1); null if the plant gives nothing now. */
export function pickPart(p: PlantDef, level: number, hour: number, roll: number): Part | null {
  const open = partsOf(p, level, hour);
  if (!open.length) return null;
  let r = roll * open.reduce((n, o) => n + o.w, 0);
  for (const o of open) if ((r -= o.w) < 0) return o.part;
  return open[open.length - 1].part;
}

/** Practice for gathering a part: more for the rarer and dearer. */
export function partXp(part: Part, value: number): number {
  return 2 + Math.round(0.5 * ((part.min ?? 1) - 1)) + Math.min(8, Math.round(value / 4));
}

/** The lowest level at which a plant gives anything (at any hour). */
export function firstLevel(p: PlantDef): number {
  return Math.min(...p.parts.map((q) => q.min ?? 1));
}

/** Where a good is found (recipes.ts reads it as one of the good's signs); every good's is in
 *  data/forage.ts (HABITAT). */
export type Habitat = "wayside" | "field" | "water" | "hedge" | "tree" | "deadwood" | "rock";

/** For the map compiler: every plant names a real landscape prop (by name) and real goods
 *  (`items`: the item ids there are). */
export function checkPlants(propNames: Set<string>, items: Set<string>): string[] {
  const errs: string[] = [];
  for (const [name, p] of Object.entries(PLANTS)) {
    if (!propNames.has(name)) errs.push(`plant ${name}: no landscape prop of that name`);
    if (!p.parts.length) errs.push(`plant ${name}: gives nothing`);
    for (const q of p.parts) if (!items.has(q.item)) errs.push(`plant ${name}: unknown item ${q.item}`);
  }
  return errs;
}
