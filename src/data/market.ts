// What makes prices differ from place to place, and how far apart a shop's asking and paying prices
// are (src/market.ts; the rules are in docs/people.md, Shops).
//
// Every trading place (a town, or a lone house in the country) has a local price for each item: its
// worth, made dearer the further the place is by road from where the item comes from. An item comes
// from the ground (the plants, waters and creatures of the maps), from the shops that make or land it,
// and from the SOURCES below. Roads through dangerous country count for more than safe ones. The
// routes and where wild goods are found are measured by the map compiler (trade_routes.ts).

import type { ItemKind } from "../itemtext";
import { FISH } from "./fish";

/** What a shop asks for its wares, as a share of the local price (a shop's `markup`). */
export const ASKS = {
  /** Most shops. */
  usual: 1.1,
  /** Those who sell what they make or catch themselves, at their door. */
  door: 1.02,
  /** City shops, with a city's rents. */
  city: 1.18,
};

/** What a shop pays, as a share of the local price (a shop's `share`, or a `buys` entry's). */
export const PAYS = {
  /** A dealer in the thing: the fishwife for fish, the herbwife for herbs, the bank for gems. */
  dealer: 0.8,
  /** Something they take on the side: an inn buying the catch, a smith buying old blades. */
  side: 0.68,
  /** Whatever anyone brings (a pedlar, a general store's whole kinds). */
  any: 0.55,
};

/** How the local price moves with distance from where a thing comes from. A place's nearness to an
 *  item's sources is the sum of their weights, each falling by e for every `reach` of road
 *  (danger-weighted metres) between them; the best-supplied place prices it at `best` of its worth,
 *  and each other place `swing` dearer for every e-fold it falls short of that, up to `most`. */
export const LOCAL = {
  reach: 450,
  swing: 0.22,
  best: 0.9,
  most: 1.7,
  /** All the wild ground an item grows or is caught on, together, weighs this against one maker. */
  wild: 1,
  /** A place below this share of the best place's nearness counts as having this much (so an item
   *  found in one corner of the island is not priced past `most` everywhere else). */
  floor: 1e-4,
};

/** LOCAL.swing for each kind of thing, as a share of it: arms and armour, scrolls and recipes are worth
 *  much for their weight and keep for ever, so carrying them far adds little to their price; food,
 *  herbs, hides and timber are bulky or spoil. */
export const SWING_BY_KIND: Record<ItemKind | "written", number> = {
  arms: 0.35,
  armour: 0.35,
  written: 0.35,
  provisions: 1,
  goods: 1,
};

/** How the map compiler measures a road between two places (trade_routes.ts): metres along it on a
 *  grid of `cell` metres, `offRoad` times as costly off the roads, and each stretch costlier for the
 *  monsters near it: one more time for every `threat` of their XP within `near` metres, up to `most`
 *  more. */
export const ROUTE = {
  cell: 8,
  offRoad: 3,
  /** Within this many metres of a road's middle line counts as on it. */
  road: 5,
  near: 45,
  threat: 80,
  most: 3,
};

const SEA_FISH = FISH.filter((f) => f.where.sea).map((f) => f.id);
const SHELLFISH = ["mussels", "periwinkles", "clams"];

/** Places that supply things beyond what their shops sell and the ground gives: the fishing boats.
 *  `weight` is against one maker (a shop that sells it) and LOCAL.wild (all the wild ground). */
export const SOURCES: { items: string[]; at: string; weight: number }[] = [
  // The boats land the sea's catch on Gullhaven's quay, and some at Aldermouth's.
  { items: [...SEA_FISH, ...SHELLFISH], at: "gullhaven", weight: 6 },
  { items: [...SEA_FISH, ...SHELLFISH], at: "aldermouth", weight: 1.5 },
];
