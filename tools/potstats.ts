// How often a pot makes something: the measure the potion and food recipes are tuned by
// (docs/design/potions_plan.md). `npm run potstats` prints it (tools/potstats.mjs).
//
// Brewing: every pair of plants and animal parts, and samples of three and four; a potion's
// strength and how many effects it holds come from the result. Cooking: every pair, and samples
// of three and four, from what a cook would put in a pot (edible things), counted apart for pots
// with meat or fish in them and pots of plants alone.
//
// Last, what a day at the pot is worth to a cook or brewer at some levels of their skill
// (`craft`, data/skills.ts): the worth of what comes out, less that of what went in.

import { PLANT_KINDS, SCARCITY_NAMES, attributesOf } from "../src/attributes";
import { POTION_RECIPES } from "../src/potions";
import { POTION_BASES } from "../src/data/potions";
import { ITEMS } from "../src/rpg";
import { type Mode, craft, isIngredient, mix, slotsText } from "../src/recipes";
import { DISHES } from "../src/data/dishes";

/** What the design asks for. */
export const TARGETS = {
  /** Share of two-thing brews that make a potion. */
  brewPairs: 0.8,
  /** Share of three-thing brews that make a potion stronger than weak, or of two effects. */
  brewTriplesBetter: 0.3,
  /** Share of pots holding meat or fish that make a dish. */
  cookMeat: 0.9,
  /** Share of pots of plants alone that make a dish. */
  cookPlants: 0.5,
};

/** Pots a cook or brewer fills in a day at it, and the levels of skill to reckon for. */
const DAY_POTS = 12;
const LEVELS = [1, 10, 20, 50];

/** Seeded random numbers (mulberry32), so a report is the same run to run. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pc = (n: number, of: number) => (of ? `${((100 * n) / of).toFixed(1)}%` : "-");

/** Every unordered pair (a thing may be paired with itself), or `samples` random pots of `n`. */
function pots(pool: string[], n: number, samples: number, rnd: () => number): string[][] {
  if (n === 2 && pool.length * pool.length <= samples * 4) {
    const out: string[][] = [];
    for (let i = 0; i < pool.length; i++) for (let j = i; j < pool.length; j++) out.push([pool[i], pool[j]]);
    return out;
  }
  return Array.from({ length: samples }, () => Array.from({ length: n }, () => pool[Math.floor(rnd() * pool.length)]));
}

export interface PotStats {
  lines: string[];
  warnings: string[];
}

/** The report. */
export function potStats(samples = 20000): PotStats {
  const lines: string[] = [];
  const warnings: string[] = [];
  const rnd = rng(7);
  const all = Object.keys(ITEMS).filter((id) => isIngredient(id) && !id.startsWith("prime_") && !id.startsWith("smoked_"));
  const kind = (id: string) => attributesOf(id)?.kind ?? null;
  const animal = (id: string) => ["fish", "seafood", "meat"].includes(kind(id) ?? "");
  const edible = (id: string) => attributesOf(id)?.edible === "edible";

  // ---------------------------------------------------------------- brewing
  const brewPool = all.filter((id) => (PLANT_KINDS as (string | null)[]).includes(kind(id)) || kind(id) === "parts");
  lines.push(`Brewing: ${brewPool.length} plants and parts, ${POTION_RECIPES.length} recipes for ${Object.keys(POTION_BASES).length} potions`);
  const madeBy = new Map<string, number>();
  const recipeHits = new Map<string, number>();
  for (const n of [2, 3, 4]) {
    const list = pots(brewPool, n, samples, rnd);
    let made = 0, better = 0;
    const by = new Map<string, number>();
    for (const p of list) {
      const o = mix("brew", p);
      if (!o.ok) continue;
      made++;
      by.set(o.item, (by.get(o.item) ?? 0) + 1);
      const base = o.item.replace(/^potion_/, "").replace(/_(weak|regular|strong|long)$/, "");
      madeBy.set(base, (madeBy.get(base) ?? 0) + 1);
      recipeHits.set(o.recipe!, (recipeHits.get(o.recipe!) ?? 0) + 1);
      if (o.variant !== "weak" || (o.effects ?? 1) > 1) better++;
    }
    lines.push(`  ${n} things (${list.length} pots): ${pc(made, list.length)} make a potion, ${pc(better, list.length)} better than weak or of two effects; ${by.size} kinds made`);
    if (n === 2 && made / list.length < TARGETS.brewPairs) warnings.push(`brewing: ${pc(made, list.length)} of pairs make a potion (want ${pc(TARGETS.brewPairs, 1)})`);
    if (n === 3 && better / list.length < TARGETS.brewTriplesBetter) warnings.push(`brewing: ${pc(better, list.length)} of three-thing brews are better than weak (want about ${pc(TARGETS.brewTriplesBetter, 1)})`);
  }

  const never = Object.keys(POTION_BASES).filter((b) => !madeBy.has(b));
  lines.push(`  Potions made most: ${[...madeBy].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([b, n]) => `${b} ${n}`).join(", ")}`);
  lines.push(`  Potions made least: ${[...madeBy].sort((a, b) => a[1] - b[1]).slice(0, 12).map(([b, n]) => `${b} ${n}`).join(", ")}`);
  if (never.length) lines.push(`  Never made by a random pot: ${never.join(", ")}`);
  const idle = POTION_RECIPES.filter((r) => !recipeHits.has(r.id));
  if (idle.length) {
    lines.push(`  ${idle.length} recipes never hit by a random pot:`);
    for (const r of idle) lines.push(`    ${POTION_BASES[r.makes]?.name ?? r.makes} (${r.variant}): ${slotsText(r.id)}`);
  }

  // ---------------------------------------------------------------- cooking
  const food = all.filter(edible);
  const meatFish = food.filter(animal);
  const plants = food.filter((id) => !animal(id));
  const dishHits = new Set<string>();
  lines.push(`Cooking: ${food.length} edible things (${meatFish.length} meat and fish, ${plants.length} plants and staples)`);
  for (const n of [2, 3, 4]) {
    // With meat or fish: one of them, the rest from anything edible.
    const withMeat: string[][] = n === 2
      ? meatFish.flatMap((m) => food.map((f) => [m, f]))
      : Array.from({ length: samples }, () => [meatFish[Math.floor(rnd() * meatFish.length)], ...Array.from({ length: n - 1 }, () => food[Math.floor(rnd() * food.length)])]);
    const plain = pots(plants, n, samples, rnd);
    const rate = (list: string[][]) => list.filter((p) => {
      const o = mix("cook", p);
      if (o.ok) dishHits.add(o.item);
      return o.ok;
    }).length;
    const a = rate(withMeat), b = rate(plain);
    lines.push(`  ${n} things: with meat or fish ${pc(a, withMeat.length)} (${withMeat.length} pots); plants alone ${pc(b, plain.length)} (${plain.length} pots)`);
    if (a / withMeat.length < TARGETS.cookMeat) warnings.push(`cooking: ${n}-thing pots with meat or fish make a dish ${pc(a, withMeat.length)} of the time (want ${pc(TARGETS.cookMeat, 1)})`);
    if (b / plain.length < TARGETS.cookPlants) warnings.push(`cooking: ${n}-thing pots of plants alone make a dish ${pc(b, plain.length)} of the time (want ${pc(TARGETS.cookPlants, 1)})`);
  }

  const idleDishes = Object.keys(DISHES).filter((d) => !dishHits.has(d));
  if (idleDishes.length) lines.push(`  ${idleDishes.length} dishes never made by a random pot: ${idleDishes.map((d) => DISHES[d].name).join(", ")}`);

  // ---------------------------------------------------------------- a day's work
  // Pots of two and three that make something, drawn as above (a cook's with meat or fish in half).
  const worth = (id: string) => ITEMS[id].value;
  const day = (mode: Mode, draw: (n: number) => string[]) => {
    const good = Array.from({ length: samples }, (_, i) => draw(2 + (i % 2)))
      .flatMap((p) => { const out = mix(mode, p); return out.ok ? [{ p, out }] : []; });
    const each = (n: number) => (DAY_POTS * n) / good.length;
    const cost = each(good.reduce((n, g) => n + g.p.reduce((a, id) => a + worth(id), 0), 0));
    return LEVELS.map((level) => {
      let made = 0, extra = 0, better = 0, saved = 0;
      for (const { p, out } of good) {
        const c = craft(p, out, level, rnd);
        made += c.qty * worth(c.item) + (c.saved ? worth(c.saved) : 0);
        extra += +c.extra; better += +c.better; saved += +!!c.saved;
      }
      const of = (n: number) => pc(n, good.length);
      return `  level ${level}: ${Math.round(each(made))}c from ${Math.round(cost)}c of ingredients, ${Math.round(each(made) - cost)}c gained (one more ${of(extra)}, a better grade ${of(better)}, something left over ${of(saved)})`;
    });
  };
  const any = (pool: string[]) => pool[Math.floor(rnd() * pool.length)];
  lines.push(`A day's cooking (${DAY_POTS} pots that make something, at their worth):`);
  lines.push(...day("cook", (n) => [any(rnd() < 0.5 ? meatFish : food), ...Array.from({ length: n - 1 }, () => any(food))]));
  lines.push(`A day's brewing (the same):`);
  lines.push(...day("brew", (n) => Array.from({ length: n }, () => any(brewPool))));

  // ---------------------------------------------------------------- attributes
  const count = <T extends string>(f: (id: string) => T | null | undefined) => {
    const m = new Map<string, number>();
    for (const id of all) { const k = f(id); if (k) m.set(k, (m.get(k) ?? 0) + 1); }
    return [...m].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", ");
  };
  lines.push(`Kinds: ${count(kind)}`);
  lines.push(`Colours: ${count((id) => attributesOf(id)?.colour)}`);
  lines.push(`Habitats: ${count((id) => attributesOf(id)?.home)}`);
  lines.push(`Scarcity: ${count((id) => { const s = attributesOf(id)?.scarcity; return s ? SCARCITY_NAMES[s] : null; })}`);
  lines.push(`Day parts: ${count((id) => attributesOf(id)?.times.join("+") || "any")}`);
  return { lines, warnings };
}
