// What a try at a trade gives, by the level of whoever works, the hour and the place: a plant
// gathered, a fish landed, a load of wood, a carcass butchered or skinned. The one set of rules
// for the player and the party (trades.ts) and for the company's people: nothing here knows of the
// screen, the bag or the player. Every chance is drawn from the `rng` given, so their day can
// be worked out again and come out the same.
//
// How long each takes is here too (seconds). The chances themselves are in rpg.ts and forage.ts.

import { GEMS, CARATS, CARAT_ODDS, type Gem, type Metal, type Mineral, oreId, roughId } from "./data/minerals";
import { WOOD } from "./data/plants";
import { MINING, RARITY, RICHNESS, ROCKS } from "./data/rocks";
import { FORAGE_TIME, type Part, type PlantDef, SMALL_REGROW, forageDouble, forageSpoil, partXp, pickPart, plantRegrow } from "./forage";
import { CHOP_TIME, DRESS_TIME, FISH_WAIT, type FishDef, type FishingSpot, ITEMS, bigChance, biteScale, hideChance, meatShare, primeChance, timberChance, workScale, yewChance } from "./rpg";

type Rng = () => number;

/** How deep water must be to fish in, and how close one comes to a tree to cut it or to a plant to
 *  gather from it (past its own collision radius), metres. How far out a line goes is castReach
 *  in rpg.ts. */
export const FISH_DEPTH = 0.3;
export const CHOP_REACH = 1.4;
export const FORAGE_REACH = 1.1;
export const MINE_REACH = 1.2;

/** What a try gave: goods, each with how many (none: spoiled), and the practice it is worth. */
export interface Haul {
  goods: [item: string, qty: number][];
  xp: number;
}

// ---------------------------------------------------------------- foraging

/** One gathering from a plant: a part of it by skill and hour, now and then two, or spoiled in the
 *  picking. Null when it has nothing worth taking at this hour. */
export function gather(plant: PlantDef, level: number, hour: number, rng: Rng): (Haul & { part: Part }) | null {
  const part = pickPart(plant, level, hour, rng());
  if (!part) return null;
  if (rng() < forageSpoil(level)) return { part, goods: [], xp: 1 };
  return { part, goods: [[part.item, rng() < forageDouble(level) ? 2 : 1]], xp: partXp(part, ITEMS[part.item].value) };
}

/** Game hours until a plant gathered (a small one), or picked over, is there to gather again. */
export function regrowHours(plant: PlantDef, small: boolean, rng: Rng): number {
  if (!small) return plantRegrow(plant);
  const [lo, hi] = SMALL_REGROW;
  return lo + rng() * (hi - lo);
}

export function gatherSecs(small: boolean, level: number): number {
  return FORAGE_TIME[small ? "small" : "large"] * workScale("foraging", level);
}

// ---------------------------------------------------------------- fishing

/** A fish landed at a spot: the item (the big ones are a grade of their own) and its practice. */
export function landFish(fish: FishDef, level: number, spot: FishingSpot, rng: Rng): { id: string; big: boolean; xp: number } {
  const big = rng() < bigChance(level, spot);
  return { id: big ? `prime_${fish.id}` : fish.id, big, xp: big ? fish.xp * 2 : fish.xp };
}

/** Seconds until a fish comes to a line cast at a spot. */
export function biteSecs(level: number, spot: FishingSpot | null, rng: Rng): number {
  const [lo, hi] = FISH_WAIT;
  return (lo + rng() * (hi - lo)) * workScale("fishing", level) * (spot ? biteScale(spot) : 1);
}

// ---------------------------------------------------------------- wood

/** A load of wood from a tree (by its prop name, WOOD): firewood, and with skill timber or (from a
 *  yew) a stave. */
export function cutWood(tree: string, level: number, rng: Rng): Haul {
  const wood = WOOD[tree];
  const goods: Haul["goods"] = [["firewood", rng() < Math.min(0.5, 0.02 * level) ? 2 : 1]];
  let xp = 4;
  if (wood.timber && rng() < timberChance(level)) {
    xp += 3;
    goods.push(["sound_timber", 1]);
  }
  if (wood.yew && rng() < yewChance(level)) {
    xp += 8;
    goods.push(["yew_stave", 1]);
  }
  return { goods, xp };
}

export function chopSecs(level: number): number {
  return CHOP_TIME * workScale("woodcutting", level);
}

// ---------------------------------------------------------------- rocks

const COMMONEST = Math.max(...Object.values(RARITY));
/** The odds of each mineral, by level, where the rock's own do not come up (kept, as strikes are many). */
const oddsAt = new Map<number, [Mineral, number][]>();
function plainOdds(level: number): [Mineral, number][] {
  let odds = oddsAt.get(level);
  if (!odds) {
    const { per, from } = MINING.lean;
    odds = (Object.entries(RARITY) as [Mineral, number][]).map(([m, w]) => [m, w * (COMMONEST / w) ** (per * (level - from))]);
    oddsAt.set(level, odds);
  }
  return odds;
}

/** What a strike at a rock finds, if anything: one of the rock's own minerals, or any by RARITY. */
function findIn(kind: string, level: number, rng: Rng): Mineral {
  let r = rng();
  for (const [m, share] of Object.entries(ROCKS[kind].main) as [Mineral, number][]) if ((r -= share) < 0) return m;
  const odds = plainOdds(level);
  let left = rng() * odds.reduce((s, [, w]) => s + w, 0);
  for (const [m, w] of odds) if ((left -= w) < 0) return m;
  return odds[0][0];
}

/** The chance a strike finds anything. */
export function mineChance(kind: string, rich: number, level: number): number {
  const f = MINING.find;
  return Math.min(f.most, f.base + f.per * level + ROCKS[kind].rich + RICHNESS[rich].find);
}

/** One strike at a rock (rocks.ts): ore by the unit, one rough gem, or nothing. */
export function mineRock(rock: { kind: string; rich: number }, level: number, rng: Rng): Haul {
  const p = MINING.practice;
  if (rng() >= mineChance(rock.kind, rock.rich, level)) return { goods: [], xp: p.none };
  const m = findIn(rock.kind, level, rng);
  const xp = p.find + Math.round(p.rare * Math.log2(COMMONEST / RARITY[m]));
  // Practice and rich ground: 0 for a beginner on poor ground, 1 at level 50 there.
  const more = level / 50 + RICHNESS[rock.rich].more;
  if (!(m in GEMS)) {
    const [lo, hi] = MINING.amount[m];
    return { goods: [[oreId(m as Metal), lo + Math.floor(rng() * ((hi - lo) * more + 1))]], xp };
  }
  const step = 1 + (level + 50 * RICHNESS[rock.rich].more) / MINING.gems;
  const odds = CARAT_ODDS.map((w, k) => w * step ** k);
  let left = rng() * odds.reduce((s, w) => s + w, 0);
  const k = Math.max(0, odds.findIndex((w) => (left -= w) < 0));
  return { goods: [[roughId(m as Gem, CARATS[k]), 1]], xp };
}

export function mineSecs(level: number): number {
  return MINING.secs * workScale("mining", level);
}

// ---------------------------------------------------------------- carcasses

/** Meat from a carcass (its def's `carcass.meat`): a share of it by skill, some of it prime with
 *  practice. None when it was spoiled in the cutting. */
export function butcher([id, qty]: [item: string, qty: number], level: number, rng: Rng): Haul {
  const n = Math.floor(qty * meatShare(level) + rng());
  let prime = 0;
  for (let i = 0; i < n; i++) if (rng() < primeChance(level)) prime++;
  const goods: Haul["goods"] = [];
  if (n > prime) goods.push([id, n - prime]);
  if (prime) goods.push([`prime_${id}`, prime]);
  return { goods, xp: 3 + 2 * qty };
}

/** A carcass's hide (its def's `carcass.hide`): taken off whole, or ruined, by skill; fine with
 *  practice. */
export function skin(hide: string, level: number, rng: Rng): Haul {
  if (rng() >= hideChance(level)) return { goods: [], xp: 1 };
  return { goods: [[rng() < primeChance(level) ? `prime_${hide}` : hide, 1]], xp: 4 + Math.round(ITEMS[hide].value / 4) };
}

export function dressSecs(skill: "butchery" | "skinning", level: number): number {
  return DRESS_TIME * workScale(skill, level);
}
