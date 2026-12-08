// Every weapon, piece of armour, shield and ring or neck-piece: a range of each from cheap to
// rare, many with magic in them (src/gear.ts: a Charm while worn, a weapon's Edge). Plain kit that
// is hand-priced gives its `value`; the rest is priced from attack or defence. Trade tools
// (fishing rod, skinning knife) are in items.ts. Item ids are
// the names in snake case, like every item's (docs/player.md); where each is sold or found is
// in the shops (src/people) and loot tables (creatures.ts).
//
// The lists are weapons.ts, armour.ts and jewellery.ts; this merges them into GEAR_ITEMS by id,
// which rpg.ts merges into ITEMS.

import type { ItemDef } from "../rpg";
import { ARMOUR_ITEMS } from "./armour";
import { JEWELLERY_ITEMS } from "./jewellery";
import { WEAPON_ITEMS } from "./weapons";

/** An item's id: its name in snake case, without apostrophes (docs/player.md). */
export function idOf(name: string): string {
  return name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export const GEAR_ITEMS: Record<string, ItemDef> = {};
for (const d of [...WEAPON_ITEMS, ...ARMOUR_ITEMS, ...JEWELLERY_ITEMS]) {
  const id = idOf(d.name);
  if (GEAR_ITEMS[id]) throw new Error(`gear: two items named ${d.name}`);
  GEAR_ITEMS[id] = d;
}
