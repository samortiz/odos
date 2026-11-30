// Petronel, Fulk's wife, cook of the Anchor (int_ald_inn): sells written recipes for every dish
// she knows, at city prices: Aldermouth's recipe-seller.

import type { PersonDef } from "../../talk";

export const petronel: PersonDef = {
  name: "Petronel",
  title: "cook at the Anchor",
  ties: [{ who: "fulk", is: "husband" }, { who: "avelina", is: "daughter" }, { who: "walter", is: "buys his bread" }],
  looks: { kind: "goodwife", variant: "sky_red" },
  day: [
    { from: 6, at: "int_ald_inn/kitchen", wander: 1, acts: ["work"] },
    { from: 9, at: "aldermouth/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ald_inn/kitchen", wander: 1, acts: ["work", "talk"] },
    { from: 22, at: "int_ald_inn_chambers/petronel_bed", sleep: true },
  ],
  asleep: ["...more pepper... the earl's cook uses more pepper..."],
  shop: {
    name: "Petronel's Receipts",
    kinds: ["recipes"],
    say: ["A city kitchen's receipts. The earl's cook paid me for one of them, once."],
    sells: [{ item: "recipe_dish_stew" }, { item: "recipe_dish_fish_stew" }, { item: "recipe_dish_roast" }, { item: "recipe_dish_baked_fish" },
      { item: "recipe_dish_mushroom_fry" }, { item: "recipe_dish_pudding" }, { item: "recipe_dish_jam" }, { item: "recipe_dish_trencher" },
      { item: "recipe_dish_porridge" }, { item: "recipe_dish_pottage" }],
  },
  gifts: { love: ["dish_baked_fish", "sea_bass", "prime_venison"], like: ["@fish", "@meat", "@herbs"], dislike: ["@weapons"], hint: "the best of the hunt or the sea, for the pot; fish baked with herbs, done well." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Out of my kitchen." },
      first: { say: "Petronel; I cook at the Anchor. If you've a taste for anything better than village mutton, I sell my receipts.", options: [{ text: "Show me your receipts. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "market" }, text: "Herlewin's raised his prices again. What is it?" }, "Yes, love?"], options: [{ text: "Show me your receipts. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
