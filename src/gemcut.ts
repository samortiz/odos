// The rules of cutting gems, with no screen or player in them (numbers in data/gemcutting.ts). Everything that can
// become of a stone is worked out with its chance (cutOdds); the window (gempage.ts) shows those, and a
// cut (cutGem) is one draw from them.

import { CARATS, type Cut, GEMS, type Gem, gemId, roughId } from "./data/minerals";
import { GEMCUTTING } from "./data/gemcutting";
import { ITEMS, gain, workScale } from "./rpg";

export interface Rough {
  gem: Gem;
  carats: number;
}

/** What may become of a stone: the cut gem (null: nothing), its chance, and the practice in it. */
export interface Outcome {
  item: string | null;
  p: number;
  /** It was cut as meant, not spoiled. */
  good: boolean;
  carats: number;
  cut?: Cut;
  xp: number;
}

const GEM_IDS = Object.keys(GEMS) as Gem[];
const ROUGHS = new Map<string, Rough>(GEM_IDS.flatMap((gem) => CARATS.map((carats): [string, Rough] => [roughId(gem, carats), { gem, carats }])));

/** The stone an item is, if it is a rough one. */
export const roughOf = (item: string): Rough | undefined => ROUGHS.get(item);
export const ROUGH_IDS = [...ROUGHS.keys()];

/** The chance of cutting a stone without spoiling it. */
export function cutChance({ gem, carats }: Rough, level: number): number {
  const c = GEMCUTTING.chance;
  const size = CARATS.indexOf(carats as (typeof CARATS)[number]);
  const rare = (c.rare * GEM_IDS.indexOf(gem)) / (GEM_IDS.length - 1);
  return Math.min(c.most, Math.max(c.least, c.base + c.perLevel * (level - 1) - c.size * size - rare));
}

/** The chance of each quality in a stone that is cut. */
export function qualityOdds(level: number): Record<Cut, number> {
  const fine = gain(GEMCUTTING.fine, level - 1);
  const poor = Math.max(0, GEMCUTTING.poor.base - GEMCUTTING.poor.perLevel * (level - 1));
  return { poor, good: 1 - fine - poor, fine };
}

/** Everything that may become of a rough stone; the chances add up to 1. */
export function cutOdds(rough: Rough, level: number): Outcome[] {
  const { gem, carats } = rough;
  const size = CARATS.indexOf(carats as (typeof CARATS)[number]);
  const p = cutChance(rough, level);
  const out: Outcome[] = [];
  const xpOf = (of: { base: number; worth: number; most: number }, item: string) => Math.min(of.most, of.base + of.worth * ITEMS[item].value);
  // Its size, and one smaller. The smallest stays as it is.
  const keep = GEMCUTTING.whole;
  const whole = size ? Math.min(keep.most, keep.base + keep.perLevel * (level - 1)) : 1;
  for (const [k, share] of [[size, whole], [size - 1, 1 - whole]] as const) {
    if (share <= 0) continue;
    for (const [cut, q] of Object.entries(qualityOdds(level)) as [Cut, number][]) {
      if (q <= 0) continue;
      const item = gemId(gem, CARATS[k], cut);
      out.push({ item, p: p * share * q, good: true, carats: CARATS[k], cut, xp: xpOf(GEMCUTTING.practice.cut, item) });
    }
  }
  const xp = xpOf(GEMCUTTING.practice.spoiled, roughId(gem, carats));
  const saved = size >= 2 ? GEMCUTTING.saved : 0;
  if (saved) out.push({ item: gemId(gem, CARATS[size - 2], "poor"), p: (1 - p) * saved, good: false, carats: CARATS[size - 2], cut: "poor", xp });
  out.push({ item: null, p: (1 - p) * (1 - saved), good: false, carats: 0, xp });
  return out;
}

/** Cuts a stone. */
export function cutGem(rough: Rough, level: number, rng: () => number): Outcome {
  const odds = cutOdds(rough, level);
  let left = rng();
  return odds.find((o) => (left -= o.p) < 0) ?? odds.at(-1)!;
}

export const cutSecs = (level: number) => GEMCUTTING.secs * workScale("gemcutting", level);
