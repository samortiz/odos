// Amice, clothier on the High Street (int_ald_clothier): fine cloth from Hillcrest wool and silk
// off the ships; her husband Rainald tailors.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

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
    { from: 21, at: "int_ald_clothier/amice_bed", sleep: true },
  ],
  asleep: ["...the earl's daughter wants blue..."],
  shop: { name: "Amice's", kinds: ["clothes"], say: ["Hillcrest wool and southern silk. A city wardrobe."],
    sells: [{ item: "woad_tunic" }, { item: "madder_tunic" }, { item: "wool_hose" }, { item: "madder_hose" }, { item: "leather_gloves" }, { item: "riding_boots" },
      { item: "turnshoes" }, { item: "padded_gambeson" }, { item: "bone_charm", opinion: 10 }],
    markup: 1.2, buys: [...buys(["fleece", "prime_fleece"], 1.2), ...buys(["spider_silk", "nettle_fibre"], 0.7)] },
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
