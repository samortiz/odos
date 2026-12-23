// The rules of making things, at the anvil and at the bowyer's bench alike, with no screen or player in them (numbers in
// data/making.ts; the forms in data/smithing.ts and data/bowyery.ts; what a made thing is, made.ts).

import { BOWYER_FORMS } from "./data/bowyery";
import { BUFFS, ENCHANTING, GEM_POWERS } from "./data/enchanting";
import { MAKING, QUALITIES } from "./data/making";
import { METALS, type Metal, ingotId, oreId } from "./data/minerals";
import { FORMS } from "./data/smithing";
import { isSpell } from "./enchantment";
import { type MakingCraft, type Plan, type Quality, formOf, hardness, madeId, madeSpec, needsOf, stuffOf } from "./made";
import { ITEMS, workScale } from "./rpg";

type Goods = Record<string, number>;
type Rng = () => number;

const WOOD = new Set(["sound_timber", "yew_stave", "firewood"]);
const METAL = new Map((Object.keys(METALS) as Metal[]).map((m) => [ingotId(m), m]));

export function makeChance(plan: Plan, level: number): number {
  const c = MAKING.chance;
  return Math.min(c.most, Math.max(c.least, c.base + c.per * (level - hardness(plan))));
}

export function makeSecs(plan: Plan, level: number): number {
  return (MAKING.secs.base + MAKING.secs.per * hardness(plan)) * workScale(formOf(plan.form)!.craft, level);
}

/** How well it comes out, if it does: the share of successes of each quality. The better the chance, the better the work. */
export function qualityShares(chance: number): Record<Quality, number> {
  const ids = Object.keys(QUALITIES) as Quality[];
  const out = {} as Record<Quality, number>;
  ids.forEach((q, i) => {
    const from = Math.min(chance, QUALITIES[q].by);
    const to = i + 1 < ids.length ? Math.min(chance, QUALITIES[ids[i + 1]].by) : chance;
    out[q] = (to - from) / chance;
  });
  return out;
}

/** Practice in a try. */
export function makeXp(plan: Plan, level: number, made: boolean): number {
  const p = MAKING.practice;
  const hard = hardness(plan);
  const fade = Math.max(p.least, 1 - p.fades * Math.max(0, level - hard - p.easy));
  return (p.base + p.per * hard) * (made ? 1 : p.failed) * fade;
}

/** What a try came to. */
export interface Making {
  /** The thing made (or the batch, or what came of a spoiled one), and how many; null for nothing. */
  item: string | null;
  qty: number;
  made: boolean;
  quality?: Quality;
  /** What it used up. The rest is not touched. */
  spent: Goods;
  /** Gems broken in a failure. */
  broken: string[];
  xp: number;
}

/** So many, a share at a time: the odd part of one is one, by luck. */
const some = (n: number, rng: Rng) => Math.floor(n + rng());

/** One try at making something. */
export function make(plan: Plan, level: number, rng: Rng): Making {
  const f = formOf(plan.form)!;
  const needs = needsOf(plan);
  const chance = makeChance(plan, level);
  const by = chance - rng();
  if (by > 0) {
    const quality = (Object.keys(QUALITIES) as Quality[]).filter((q) => by >= QUALITIES[q].by).at(-1)!;
    const spent: Goods = { ...needs };
    for (const g of plan.gems) spent[g] = (spent[g] ?? 0) + 1;
    const xp = makeXp(plan, level, true);
    if (f.batch) return { item: f.batch.item, qty: f.batch.qty, made: true, spent, broken: [], xp };
    return { item: madeId({ ...plan, quality, enchantable: true }), qty: 1, made: true, quality, spent, broken: [], xp };
  }
  const { loss } = MAKING;
  const spent: Goods = {};
  const part = ([lo, hi]: number[]) => lo + rng() * (hi - lo);
  for (const [id, n] of Object.entries(needs)) {
    // A string is kept; what else goes into a batch (resin, brimstone) is spent on it.
    const lost = METAL.has(id) ? some(n * part(loss.metal), rng) : WOOD.has(id) ? Math.max(1, some(n * part(loss.wood), rng)) : f.batch ? n : 0;
    if (lost > 0) spent[id] = Math.min(n, lost);
  }
  const broken = plan.gems.filter(() => rng() < loss.gem);
  for (const g of broken) spent[g] = (spent[g] ?? 0) + 1;
  return { item: f.batch?.item ?? null, qty: f.batch ? Math.floor(f.batch.qty * loss.batch) : 0, made: false, spent, broken, xp: makeXp(plan, level, false) };
}

/** Can it be taken apart at the bowyer's bench? Only a bowyer's own work. */
export const comesApart = (id: string) => {
  const s = madeSpec(id);
  return !!s && formOf(s.form)!.craft === "bowyery";
};

/** What a stave or bow gives back when it is taken apart: every gem, most of the metal, one piece of its wood. */
export function takeApart(id: string): Goods {
  const s = madeSpec(id)!;
  const out: Goods = {};
  const add = (item: string, n: number) => n > 0 && (out[item] = (out[item] ?? 0) + n);
  for (const [item, n] of Object.entries(needsOf(s))) {
    const metal = METAL.get(item);
    if (metal) {
      // By the grain where the metal is weighed so; else to the nearest ingot.
      const { perIngot } = METALS[metal];
      const units = Math.round(n * MAKING.apart.metal * perIngot);
      add(item, Math.floor(units / perIngot));
      if (perIngot > 1) add(oreId(metal), units % perIngot);
    } else if (WOOD.has(item)) add(item, Math.min(n, MAKING.apart.wood));
  }
  for (const g of s.gems) add(g, 1);
  return out;
}

/** Mistakes in the forms, and in the magic that can be laid on them, for the map compiler. */
export function checkForms(): string[] {
  const out: string[] = [];
  for (const id of Object.keys(BUFFS)) if (isSpell(id)) out.push(`enchanting: ${id} is a buff and a spell too`);
  for (const [gem, p] of Object.entries(GEM_POWERS)) for (const b of Object.keys(p.buffs)) if (!BUFFS[b]) out.push(`enchanting: ${gem} suits ${b}, which is no buff`);
  for (const id of Object.keys(BUFFS)) if (!Object.values(GEM_POWERS).some((p) => p.buffs[id] === 1)) out.push(`enchanting: no stone suits ${id}`);
  for (const id of Object.keys(ENCHANTING.material)) if (!ITEMS[id]) out.push(`enchanting: ${id} is no item`);
  const crafts: [MakingCraft, typeof FORMS][] = [["smithing", FORMS], ["bowyery", BOWYER_FORMS]];
  for (const [craft, forms] of crafts) {
    for (const [id, f] of Object.entries(forms)) {
      if (f.craft !== craft) out.push(`making: ${id} is listed under ${craft} but is ${f.craft}`);
      if (/[^a-z_]/.test(id)) out.push(`making: ${id} can't be written in an item's id`);
      if (craft === "bowyery" && FORMS[id]) out.push(`making: ${id} is in both crafts`);
      if (f.batch && !ITEMS[f.batch.item]) out.push(`making: ${id} makes ${f.batch.item}, which is no item`);
      if (!f.batch && !f.slot) out.push(`making: ${id} is worn nowhere`);
      for (const stuff of f.stuffs) {
        if (!stuffOf(stuff)) {
          out.push(`making: ${id} is made of ${stuff}, which is nothing`);
          continue;
        }
        const missing = Object.keys(needsOf({ form: id, stuff })).filter((n) => !ITEMS[n]);
        if (missing.length) out.push(`making: ${id} needs ${missing.join(", ")}, which is no item`);
        else if (!f.batch && !ITEMS[madeId({ form: id, stuff, quality: "good", gems: [], enchantable: true })]) out.push(`making: ${id} of ${stuff} can't be read back from its id`);
      }
    }
  }
  return out;
}
