// Bennet, the baker by the square (int_hill_bakery): up before the fourth hour at his oven,
// abed by eight. Married to Joan.

import type { PersonDef } from "../../talk";
import { buys, DISH_IDS } from "../trade";

export const bennet: PersonDef = {
  name: "Bennet",
  title: "baker",
  ties: [{ who: "joan", is: "wife" }, { who: "swithun", is: "bakes for the Rest" }],
  looks: { kind: "blacksmith", variant: "murrey_brown" },
  day: [
    { from: 4, at: "int_hill_bakery/oven", doing: "baking", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_bakery/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_bakery/oven", doing: "baking", wander: 0.6, acts: ["work", "talk"] },
    { from: 17, at: "int_hill_bakery/home", doing: "home", wander: 1 },
    { from: 20, at: "int_hill_bakery/bennet_bed", sleep: true },
  ],
  asleep: ["...the fourth hour already..."],
  shop: { name: "Bennet's Bakehouse", kinds: ["bakery"], say: ["Fresh, from the fourth hour."], sells: [{ item: "loaf_of_bread", price: 2 }, { item: "mutton_pie", price: 10 }], buys: [{ item: "wild_oats", each: 2 }, { item: "hazelnuts", each: 2 }, ...buys(DISH_IDS, 0.6)] },
  gifts: { love: ["sweet_porridge", "wild_oats"], like: ["@berries", "@food"], dislike: ["@hides"], hint: "oats and nuts for the baking, and sweet porridge." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "No bread for you." },
      first: { say: "Bennet. Baker. I've been up since the fourth hour and I'll be abed by eight, so buy your loaf and let me be.", options: [{ text: "A loaf, then. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: { say: "What'll it be?", options: [{ text: "Let me see the bread. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
