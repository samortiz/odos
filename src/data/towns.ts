// The towns, and what each must have: an inn, and the kinds of shop (SHOP_KINDS in shops.ts)
// its people keep. The census (tools/census.ts, run by npm run maps) checks a town once its
// `census` is on: every house has an interior, every bed there has a sleeper (or is let to
// travellers), and the shops its people keep cover what it needs. A town is its map and the
// interiors reached through its doors; a shop is in the town when its keeper's day takes them
// there. Turn a town's census on when its people are written.

import type { ShopKind } from "../market";

export interface TownDef {
  name: string;
  /** The outdoor map the town stands in. */
  map: string;
  /** Kinds of shop it must have. */
  needs: ShopKind[];
  /** How many other kinds of shop it must have besides. */
  others?: number;
  /** Checked by the census: its people are written. */
  census: boolean;
}

/** Wares every town must sell, to anyone (not kept for friends): the census checks them. Arrows, and the
 *  first spell of each school (those that need no practice). */
export const TOWN_WARES = ["arrows", "scroll_magic_missile", "scroll_spark", "scroll_frost_shard", "scroll_mend",
  "scroll_will_o_wisp", "scroll_soothe_beast"];

/** Every kind of shop: what Aldermouth, the city, must have. */
const EVERY: ShopKind[] = ["inn", "general", "arms", "armour", "bows", "potions", "herbs", "meat", "hides", "fish",
  "recipes", "scrolls", "bakery", "clothes", "healer", "timber", "bank", "boats"];

export const TOWNS: Record<string, TownDef> = {
  millbrook: { name: "Millbrook", map: "vale_03", needs: ["inn", "arms", "armour", "general", "hides", "meat"], census: true },
  ashford: { name: "Ashford", map: "ashford", needs: ["inn", "arms", "armour", "potions", "herbs", "meat", "recipes"], others: 2, census: true },
  hillcrest: { name: "Hillcrest", map: "hillcrest", needs: ["inn", "arms", "armour", "potions", "herbs", "meat", "recipes"], others: 2, census: true },
  gullhaven: { name: "Gullhaven", map: "gullhaven", needs: ["inn", "fish", "general", "herbs", "boats"], census: true },
  aldermouth: { name: "Aldermouth", map: "aldermouth", needs: EVERY, census: true },
};
