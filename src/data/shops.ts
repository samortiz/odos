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
  clothes: "clothes and cloth",
  healer: "cures and bandages",
  timber: "wood: buys and sells timber",
  bank: "a bank: keeps the player's coin (bank.ts), and a banker to trade with",
  boats: "a boatyard: fishing gear, rope and pitch; buys timber",
} as const;
