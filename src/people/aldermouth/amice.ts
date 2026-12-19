// Amice, clothier on the High Street (int_ald_clothier): fine cloth from Hillcrest wool and silk
// off the ships; her husband Rainald tailors.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";
import { ASKS } from "../../data/market";

export const amice: PersonDef = {
  name: "Amice",
  title: "clothier",
  ties: [{ who: "rainald", is: "husband" }, { who: "wulfrun", is: "buys her cloth (the clothier, in Hillcrest)" }, { who: "muriel", is: "puts out sewing to her" }],
  looks: { kind: "goodwife", variant: "green" },
  day: [
    { from: 7, at: "int_ald_clothier/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_clothier/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_clothier/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_clothier/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_clothier_upper/amice_bed", sleep: true },
  ],
  asleep: ["...the earl's daughter wants blue..."],
  shop: { name: "Amice's", kinds: ["clothes"], say: ["Hillcrest wool and southern silk. A city wardrobe."],
    sells: [{ item: "woad_tunic" }, { item: "madder_tunic" }, { item: "wool_hose" }, { item: "madder_hose" }, { item: "leather_gloves" }, { item: "riding_boots" },
      { item: "pale_turnshoes" }, { item: "padded_gambeson" }, { item: "bone_charm", opinion: 10 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "linen_breeches" }, { item: "riding_breeches" }, { item: "travellers_coat" }, { item: "fur_lined_boots" },
      { item: "dancers_shoes", opinion: 10 }, { item: "amulet_of_health", opinion: 15 }, { item: "misers_ring", opinion: 20 },
      { item: "ring_of_swiftness", opinion: 20 }, { item: "shadow_hose", opinion: 25 }, { item: "seven_league_boots", opinion: 40 }],
    markup: ASKS.city, buys: buys(["sheepskin", "spider_silk", "nettle_fibre"]) },
  gifts: { love: ["spider_silk"], like: ["@clothes", "@trinkets"], dislike: ["@meat"], hint: "spider silk." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "We don't dress your sort." },
      first: { say: "Amice. Clothier. Wool from Hillcrest, silk from the south, and my Rainald's needle. You look as if you've walked through a hedge backwards. Twice.", options: [{ text: "Show me your cloth. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What do you need?", options: [{ text: "Show me your cloth. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
