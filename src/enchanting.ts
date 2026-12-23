// The rules of enchanting a thing the player has made (numbers and stones in data/enchanting.ts; what the magic does, enchantment.ts): the chance, part by
// part, and what comes of a try. Whatever comes of it, the thing can never be enchanted again.

import { BUFFS, ENCHANTING, GEM_POWERS } from "./data/enchanting";
import { CARATS } from "./data/minerals";
import { SPELLS } from "./data/spells";
import { type Craft, type Enchant, enchantRank, enchantSchools, givesOf, isSpell } from "./enchantment";
import { cutOf, formOf, type MadeSpec, needsOf, vesselOf } from "./made";

type Rng = () => number;

/** The one doing it: their Enchanting, and their level of a school (or Stealth). */
export interface Caster {
  level: number;
  school(craft: Craft): number;
}

/** Can these go together? One spell, one or two buffs, or a spell and a buff. */
export const goTogether = (ids: string[]) => ids.length > 0 && ids.length <= 2 && ids.filter(isSpell).length <= 1 && new Set(ids).size === ids.length;

/** How well a stone suits a piece of magic: 0 to 1. */
export function suits(gem: string, id: string): number {
  const power = GEM_POWERS[cutOf(gem)!.gem];
  if (!isSpell(id)) return Math.max(power.every ?? 0, power.buffs[id] ?? 0);
  return Math.max(0, ...Object.entries(enchantSchools(id)).map(([s, n]) => n! * (power.schools[s as Craft] ?? 0)));
}

/** What the stones in a thing add to the chance of a piece of magic, or take from it. */
function matchOf(gems: string[], id: string): number {
  if (!gems.length) return 0;
  const m = ENCHANTING.match;
  const worth = gems.map((g) => {
    const { carats, cut } = cutOf(g)!;
    return suits(g, id) * (m.least + (1 - m.least) * ((m.size * CARATS.indexOf(carats as (typeof CARATS)[number])) / (CARATS.length - 1) + m.cut[cut]));
  }).sort((a, b) => b - a);
  if (worth[0] <= 0) return m.wrong;
  const [best, ...rest] = worth;
  return m.most * Math.min(1, best + rest.reduce((s, w) => s + w * m.rest, 0)) + m.strays * rest.filter((w) => w <= 0).length;
}

/** What the thing's metal or wood adds. */
function materialOf(spec: MadeSpec): number {
  const goods = Object.keys(needsOf(spec));
  const wooden = formOf(spec.form)!.craft === "bowyery";
  return Math.max(0, ...goods.map((g) => (wooden && g === "mithril_ingot" ? ENCHANTING.tipped : ENCHANTING.material[g] ?? 0)));
}

export interface Chance {
  chance: number;
  /** What it is made up of, before it is held between the least and the most. */
  parts: { base: number; level: number; school: number; stones: number; material: number; difficulty: number };
}

/** The chance of laying these on a thing. */
export function enchantChance(spec: MadeSpec, ids: string[], who: Caster): Chance {
  const c = ENCHANTING.chance;
  const d = ENCHANTING.difficulty;
  const mean = (of: (id: string) => number) => ids.reduce((s, id) => s + of(id), 0) / ids.length;
  const hard = ids.map((id) => d.least + ((d.most - d.least) * (Math.min(d.top, enchantRank(id)) - 1)) / (d.top - 1)).sort((a, b) => b - a);
  const parts = {
    base: c.base, level: c.level * who.level,
    school: c.school * mean((id) => Math.max(...Object.entries(enchantSchools(id)).filter(([, n]) => n === 1).map(([s]) => who.school(s as Craft)))),
    stones: mean((id) => matchOf(spec.gems, id)), material: materialOf(spec),
    difficulty: -(hard[0] + hard.slice(1).reduce((s, h) => s + d.extra + h * d.second, 0)),
  };
  const sum = Object.values(parts).reduce((s, n) => s + n, 0);
  return { chance: Math.min(c.most, Math.max(c.least, sum)), parts };
}

/** What a try came to: `end` says how, and `magic` is what is in the thing now. */
export interface Enchanting {
  end: "made" | "stronger" | "more" | "stray" | "faint" | "nothing";
  magic: Enchant[];
  xp: number;
}

/** One try. */
export function enchant(spec: MadeSpec, ids: string[], who: Caster, rng: Rng): Enchanting {
  const n = ENCHANTING;
  const { chance } = enchantChance(spec, ids, who);
  const vessel = vesselOf(spec.form);
  const works = (id: string) => givesOf({ id, strength: 100 }, vessel);
  const pick = (list: string[]) => list[Math.floor(rng() * list.length)];
  const at = (strength: number) => ids.map((id) => ({ id, strength: Math.round(strength * 20) * 5 }));
  const rank = Math.max(...ids.map(enchantRank));
  const xp = n.practice.base + n.practice.rank * ids.reduce((s, id) => s + enchantRank(id), 0);
  const by = chance - rng();
  if (by > 0) {
    if (by < n.great) return { end: "made", magic: at(1), xp };
    const more = ids.length < 2 ? Object.keys(BUFFS).filter((b) => !ids.includes(b) && spec.gems.some((g) => suits(g, b) > 0)) : [];
    if (more.length && rng() < 0.5) return { end: "more", magic: [...at(1), { id: pick(more), strength: 100 }], xp };
    const over = (by - n.great) / (n.chance.most - n.great);
    return { end: "stronger", magic: at(1.05 + (n.strongest - 1.05) * Math.min(1, over)), xp };
  }
  const roll = rng();
  if (roll < n.stray) {
    // Something else of a stone's: the magic went where the stone drew it.
    const strays = Object.keys(SPELLS).filter((id) => !ids.includes(id) && enchantRank(id) <= rank + n.reach && works(id) && spec.gems.some((g) => suits(g, id) > 0));
    if (strays.length) return { end: "stray", magic: [{ id: pick(strays), strength: 100 }], xp: xp * n.practice.failed };
  } else if (roll < n.stray + n.faint) return { end: "faint", magic: at(n.weak), xp: xp * n.practice.failed };
  return { end: "nothing", magic: [], xp: xp * n.practice.failed };
}

/** Practice in a school for each rank of what was tried in it. */
export const schoolPractice = ENCHANTING.practice.school;
export const enchantSecs = () => ENCHANTING.secs;
