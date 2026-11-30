// Helpers for the people who teach trades (fishing, woodcutting, butchery, skinning) and buy
// what the trades bring in.

import { DISHES } from "../dishes";
import { FISH, ITEMS } from "../rpg";
import type { ShopDef } from "../shop";

/** What a person pays for goods, at `share` of their worth apiece (opinion shades it
 *  further), for a shop's `buys`. */
export function buys(items: string[], share = 0.8): NonNullable<ShopDef["buys"]> {
  return items.map((item) => ({ item, each: Math.max(1, Math.round(ITEMS[item].value * share)) }));
}

/** Every potion, at every strength, for those who buy them (apothecaries, herbwives, healers,
 *  general stores). */
export const DRAUGHTS: string[] = Object.keys(ITEMS).filter((id) => ITEMS[id].boon);

/** Every dish the pot makes, for those who buy cooked food (inns, bakers, general stores). */
export const DISH_IDS: string[] = Object.keys(DISHES);

/** Fish of the sea (mackerel, flounder, bass): cheap where the boats land them, in Gullhaven,
 *  and dear inland. */
export const SEA_FISH: string[] = FISH.filter((f) => f.where.sea).map((f) => f.id);
