// Walter, baker on the High Street (int_ald_bakery), with his daughter Emmeline.

import type { PersonDef } from "../../talk";
import { buys, DISH_IDS } from "../trade";
import { ASKS, PAYS } from "../../data/market";

export const walter: PersonDef = {
  name: "Walter",
  title: "baker",
  ties: [{ who: "emmeline", is: "daughter" }, { who: "ansel", is: "buys his flour" }, { who: "petronel", is: "sells her bread" }],
  looks: { kind: "village_elder", variant: "madder" },
  day: [
    { from: 4, at: "int_ald_bakery/oven", doing: "baking", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_bakery/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_bakery/oven", doing: "baking", wander: 0.6, acts: ["work", "talk"] },
    { from: 17, at: "int_ald_bakery/home", doing: "home", wander: 1 },
    { from: 20, at: "int_ald_bakery/walter_bed", sleep: true },
  ],
  asleep: ["...knead... knead..."],
  shop: { name: "Walter's Bakehouse", kinds: ["bakery"], say: ["White bread, brown bread, pies. City bread."], sells: [{ item: "loaf_of_bread" }, { item: "mutton_pie" }],
    markup: ASKS.city,
    buys: buys(["wild_oats", "hazelnuts", "blackberries", ...DISH_IDS], PAYS.side) },
  gifts: { love: ["sweet_porridge", "wild_oats"], like: ["@berries"], dislike: ["@hides"], hint: "oats and berries, and sweet porridge he didn't bake." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Walter, baker. Up at the fourth hour these forty years. White loaf, brown loaf, pies.", options: [{ text: "Let me see. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: { say: "What'll it be?", options: [{ text: "Let me see. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
