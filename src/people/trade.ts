// Helpers for the people who teach trades (fishing, woodcutting, butchery, skinning) and buy
// what the trades bring in.

import { DISHES } from "../data/dishes";
import { ITEMS } from "../rpg";
import { FISH } from "../data/fish";
import type { ShopDef } from "../shop";

/** What a person pays for goods, at `share` of their worth apiece (opinion shades it
 *  further), for a shop's `buys`. Whoever buys a good buys its prime grade too (a big fish,
 *  a prime cut, a fine hide). */
export function buys(items: string[], share = 0.8): NonNullable<ShopDef["buys"]> {
  const all = [...new Set(items.flatMap((id) => (ITEMS[`prime_${id}`] ? [id, `prime_${id}`] : [id])))];
  return all.map((item) => ({ item, each: Math.max(1, Math.round(ITEMS[item].value * share)) }));
}

/** Every potion, at every strength, for those who buy them (apothecaries, herbwives, healers,
 *  general stores). */
export const DRAUGHTS: string[] = Object.keys(ITEMS).filter((id) => ITEMS[id].draught);

/** Every dish the pot makes, for those who buy cooked food (inns, bakers, general stores). */
export const DISH_IDS: string[] = Object.keys(DISHES).filter((id) => !DISHES[id].good);

/** Fish of the sea (mackerel, flounder, bass): cheap where the boats land them, in Gullhaven,
 *  and dear inland. */
export const SEA_FISH: string[] = FISH.filter((f) => f.where.sea).map((f) => f.id);
