// Aediva, Wigmund's wife, cook of the Holly Bush (int_holly_bush): road food, and a couple of her
// receipts for sale.

import type { PersonDef } from "../../talk";

export const aediva: PersonDef = {
  name: "Aediva",
  title: "cook at the Holly Bush",
  ties: [{ who: "wigmund", is: "husband" }, { who: "tibbe", is: "son" }, { who: "elfleda", is: "trades receipts with her (in Hillcrest)" }],
  looks: { kind: "market_woman", variant: "sable_madder" },
  day: [{ from: 5, at: "int_holly_bush/kitchen", wander: 1, acts: ["work", "talk"] }, { from: 22, at: "int_holly_bush_chambers/aediva_bed", sleep: true }],
  asleep: ["...the pie's burning... no it isn't..."],
  shop: { name: "Aediva's Receipts", kinds: ["recipes"], say: ["Road food: what keeps, and what fills."], sells: [{ item: "recipe_hunters_stew" }, { item: "recipe_green_pottage" }, { item: "recipe_loaf_of_bread" }, { item: "recipe_loaded_trencher" }, { item: "recipe_venison_pasty" }, { item: "recipe_boar_with_crab_apples", opinion: 15 }] },
  gifts: { love: ["jointed_hare"], like: ["@meat", "@herbs"], dislike: ["@trophies"], hint: "a hare for the pie." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Aediva. I cook. If you like the pie, I'll sell you how it's done.", options: [{ text: "Show me your receipts. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Hungry?", options: [{ text: "Show me your receipts. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
