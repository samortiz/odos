// Petronel, Fulk's wife, cook of the Anchor (int_ald_inn): sells written recipes for every dish
// she knows, at city prices: Aldermouth's recipe-seller.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const petronel: PersonDef = {
  name: "Petronel",
  title: "cook at the Anchor",
  ties: [{ who: "fulk", is: "husband" }, { who: "avelina", is: "daughter" }, { who: "walter", is: "buys his bread" }],
  looks: { kind: "market_woman", variant: "sky_madder" },
  day: [
    { from: 6, at: "int_ald_inn/kitchen", wander: 1, acts: ["work"] },
    { from: 9, at: "aldermouth/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ald_inn/kitchen", wander: 1, acts: ["work", "talk"] },
    { from: 22, at: "int_ald_inn_chambers/petronel_bed", sleep: true },
  ],
  asleep: ["...more pepper... the earl's cook uses more pepper..."],
  shop: {
    name: "Petronel's Recipes",
    kinds: ["recipes"],
    say: ["A city kitchen's recipes. The earl's cook paid me for one of them, once."],
    sells: [{ item: "recipe_hunters_stew" }, { item: "recipe_fishermans_stew" }, { item: "recipe_herb_roast_meat" }, { item: "recipe_baked_fish_with_herbs" },
      { item: "recipe_mushroom_fry" }, { item: "recipe_hedgerow_pudding" }, { item: "recipe_bramble_jelly" }, { item: "recipe_loaded_trencher" },
      { item: "recipe_sweet_porridge" }, { item: "recipe_green_pottage" }, { item: "recipe_loaf_of_bread" },
      { item: "recipe_eel_pie" }, { item: "recipe_stuffed_pike" }, { item: "recipe_birch_sap_salmon" }, { item: "recipe_beef_collops_with_mushrooms" }, { item: "recipe_salt_baked_fish" },
      { item: "recipe_pheasant_with_bread_sauce", opinion: 10 }, { item: "recipe_sea_bass_with_sea_beet", opinion: 20 }, { item: "recipe_huntsmans_pie", opinion: 25 }],
  },
  gifts: { love: ["baked_fish_with_herbs", "sea_bass", "prime_venison"], like: ["@fish", "@meat", "@herbs"], dislike: ["@weapons"], hint: "the best of the hunt or the sea, for the pot; fish baked with herbs, done well." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Out of my kitchen." },
      first: { say: "Petronel; I cook at the Anchor. If you've a taste for anything better than village mutton, I sell my recipes.", options: [{ text: "Show me your recipes. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      ...lessons("lessons", "I've had girls from good houses sent to me to learn. They cry. If you know a kitchen already and you don't cry, I'll show you what the earl's table looks like from this side.", [
        { skill: "cooking", to: 14, from: 8, ask: "Teach me", price: 120, done: "That could go upstairs. A plain dish done perfectly is a fine dish: it's the hand, not the larder. Again tomorrow, at your own fire, and the day after." },
      ]),
      hub: { say: [{ if: { at: "market" }, text: "Herlewin's raised his prices again. What is it?" }, "Yes, love?"], options: [{ text: "Show me your recipes. (Trade)", shop: true }, { text: "Would you teach me to cook?", if: { skillUnder: ["cooking", 14] }, goto: "lessons" }, { text: "Farewell." }] },
    },
  },
};
