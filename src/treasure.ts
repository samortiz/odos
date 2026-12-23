// Treasure in chests by tier (data/chests.ts, CHEST_LOOT): what a chest holds is drawn the
// first time it is opened, always the same for one chest, so opening it again after a reload does
// not draw it anew.

import { CHEST_CONTENTS, CHEST_LOOT, type LootItem, type LootTier } from "./data/chests";
import { mulberry32 } from "./noise";

/** A seed from a name (FNV-1a). */
function seedOf(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** What a tier gives the chest called `chest` ("<map>/<place>"): coins, and different things
 *  drawn by weight. */
export function treasureOf(tier: string, chest: string): { coins: number; items: [id: string, qty: number][] } {
  const t = CHEST_LOOT[tier];
  if (!t) return { coins: 0, items: [] };
  const rng = mulberry32(seedOf(chest));
  const coins = t.coins[0] + Math.floor(rng() * (t.coins[1] - t.coins[0] + 1));
  const items: [string, number][] = [];
  const draw = (draws: number, of: LootItem[]) => {
    // Nothing is drawn twice, though it is in two bands joined together, or among the supplies too.
    let left = of.filter(([id]) => !items.some(([had]) => had === id));
    for (let i = 0; i < draws && left.length; i++) {
      let at = rng() * left.reduce((sum, [, weight]) => sum + weight, 0);
      const pick = left.find(([, weight]) => (at -= weight) < 0) ?? left[left.length - 1];
      items.push([pick[0], pick[2] ?? 1]);
      left = left.filter(([id]) => id !== pick[0]);
    }
  };
  draw(t.draws, t.items);
  if (t.supplies) draw(t.supplies.draws, t.supplies.items);
  return { coins, items };
}

/** Every item a tier may give, treasure and supplies. */
export const tierItems = (t: LootTier): LootItem[] => [...t.items, ...(t.supplies?.items ?? [])];

/** Everything the chests can hold: the fixed lists, and whatever the tiers named may give. */
export function chestHolds(tiers: string[]): Set<string> {
  return new Set([
    ...Object.values(CHEST_CONTENTS).flatMap((items) => items.map(([id]) => id)),
    ...tiers.flatMap((t) => (CHEST_LOOT[t] ? tierItems(CHEST_LOOT[t]).map(([id]) => id) : [])),
  ]);
}
