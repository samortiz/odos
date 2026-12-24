// The kinds of shop, for the towns' census (towns.ts). What each shop sells and buys is its
// keeper's (src/people/).

/** What sort of shop it is, for a town's census (data/towns.ts): what it sells, or what it buys. */
export const SHOP_KINDS = {
  inn: "an inn or tavern: food, drink and a bed",
  general: "a general store: provisions, tools and sundries",
  arms: "weapons",
  armour: "armour",
  bows: "bows and arrows",
  potions: "potions and potions",
  herbs: "buys herbs and foraged goods",
  meat: "buys meat",
  hides: "buys hides and pelts",
  fish: "fish: sells it, or buys the catch",
  recipes: "written recipes for dishes and potions",
  scrolls: "scrolls and charged staffs and wands",
  bakery: "bread and baking",
  dairy: "cheese from the dairy",
  clothes: "clothes and cloth",
  healer: "cures and bandages",
  timber: "wood: buys and sells timber",
  bank: "a bank: a banker who buys gems, gold and rare things",
  boats: "a boatyard: fishing gear, rope and pitch; buys timber",
} as const;

/** Ammunition (any item with `ammo`) is sold by the bundle as well as singly, cheaper apiece:
 *  `of` at a time for `share` of what as many bought one by one would cost (market.ts). */
export const BUNDLES: { of: number; share: number }[] = [
  { of: 10, share: 0.9 },
  { of: 25, share: 0.82 },
  { of: 50, share: 0.75 },
];
