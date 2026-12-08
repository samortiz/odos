// Herlewin, grocer and general merchant on the High Street (int_ald_store), with his wife Agnes.
// Gilbert the pedlar of Millbrook buys from him when the Pass is open.

import type { PersonDef } from "../../talk";

export const herlewin: PersonDef = {
  name: "Herlewin",
  title: "keeps the general store",
  ties: [{ who: "agnes", is: "wife" }, { who: "gilbert", is: "sells to him, when the Pass is open (the pedlar, in Millbrook)" }, { who: "gervase", is: "owes him" }],
  looks: { kind: "farmer", variant: "weld" },
  day: [
    { from: 7, at: "int_ald_store/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_store/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_store/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 19, at: "int_ald_store/home", doing: "home", wander: 1 },
    { from: 22, at: "int_ald_store_upper/herlewin_bed", sleep: true },
  ],
  asleep: ["...pepper from the south... dear, dear..."],
  shop: { name: "Herlewin's", kinds: ["general"], say: ["Everything the city needs, and spice off the ships besides."],
    sells: [{ item: "loaf_of_bread", price: 3 }, { item: "wedge_of_cheese" }, { item: "dried_meat" }, { item: "linen_bandage" }, { item: "pale_turnshoes" }, { item: "wool_hose" },
      { item: "leather_gloves" }, { item: "fishing_rod" }, { item: "skinning_knife" }, { item: "felling_axe" }, { item: "firewood", price: 2 }, { item: "antidote", opinion: 10 },
      { item: "arrows" }, { item: "satchel" }, { item: "haversack" }, { item: "travellers_pack" },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "belt_knife" }, { item: "hatchet" }, { item: "marsh_boots" }],
    buysKinds: ["goods", "provisions"], share: 0.35 },
  gifts: { love: ["gold_chalice"], like: ["@trinkets", "@drink"], dislike: ["@hides"], hint: "something fine." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "My shop's shut to you." },
      first: { say: "Herlewin. If the city needs it, I sell it: rope, salt, cloth, spice off the ships. Gilbert the pedlar comes over the Pass for my pepper, when the Pass is open. It hasn't been.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What do you need?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
