// What a craft is worked at, bought as a thing for the bag and set up in a building of the player's
// (game.ts, placing; kept in Chests.fixtures). `fixture` names the landscape asset it stands as and the
// craft it opens (workshop.ts).

import type { ItemDef } from "../rpg";

export const FIXTURE_ITEMS: Record<string, ItemDef> = {
  house_furnace: {
    name: "House Furnace", value: 900, icon: "furnace", tint: "#a85a40", fixture: { asset: "prp_269", craft: "smelting" },
    text: "A smelter's furnace in brick and iron, taken apart to carry. Set it up in a house of your own and it will smelt ore, melt down old metal and strike coin.",
  },
  anvil: {
    name: "Anvil", value: 400, icon: "anvil", tint: "#6a7078", fixture: { asset: "prp_175", craft: "smithing" },
    text: "A block of iron on an oak stump, and heavier than it looks. Set it up in a house of your own to forge at.",
  },
  bowyers_bench: {
    name: "Bowyer's Bench", value: 250, icon: "bench", tint: "#a87a48", fixture: { asset: "prp_182", craft: "bowyery" },
    text: "A long bench with a vice, and pegs along the edge for bending a bow against. Set it up in a house of your own to work wood at.",
  },
  enchanting_table: {
    name: "Enchanting Table", value: 2500, icon: "enchtable", tint: "#5a4468", fixture: { asset: "prp_268", craft: "enchanting" },
    text: "A round table of dark wood, inlaid with rings of brass, with four candles and a blue stone in the middle that is never quite still. Set it up in a house of your own to lay magic on what you have made.",
  },
  gem_table: {
    name: "Gem-Cutting Table", value: 700, icon: "gemtable", tint: "#b8783a", fixture: { asset: "prp_267", craft: "gemcutting" },
    text: "A copper wheel over a treadle, a rack of small tools and a good candle. Set it up in a house of your own to cut rough gems.",
  },
};
