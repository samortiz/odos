// Elfleda, Swithun's wife, cook of the Shepherd's Rest (int_hill_inn): sells written recipes for
// the downs dishes she cooks, Hillcrest's recipe-seller.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const elfleda: PersonDef = {
  name: "Elfleda",
  title: "cook at the Shepherd's Rest",
  ties: [{ who: "swithun", is: "husband" }, { who: "alric", is: "son" }, { who: "merewyn", is: "buys her cheese" }],
  looks: { kind: "market_woman", variant: "russet_sky" },
  day: [
    { from: 6, at: "int_hill_inn/kitchen", wander: 1, acts: ["work"] },
    { from: 9, at: "hillcrest/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_hill_inn/kitchen", wander: 1, acts: ["work", "talk"] },
    { from: 22, at: "int_hill_inn_chambers/elfleda_bed", sleep: true },
  ],
  asleep: ["...a pinch of thyme... no more..."],
  shop: {
    name: "Elfleda's Recipes",
    kinds: ["recipes"],
    say: ["The downs way of cooking. Read them by your fire."],
    sells: [{ item: "recipe_sweet_porridge" }, { item: "recipe_mushroom_fry" }, { item: "recipe_bramble_jelly" }, { item: "recipe_baked_fish_with_herbs" },
      { item: "recipe_hedgerow_pudding", opinion: 15 }, { item: "recipe_loaded_trencher", opinion: 25 },
      { item: "recipe_mutton_broth" }, { item: "recipe_peppered_goat" }, { item: "recipe_goat_with_heather", opinion: 10 }, { item: "recipe_cloudberry_curd", opinion: 20 }, { item: "recipe_salt_meat", opinion: 10 }],
  },
  gifts: { love: ["chicken_of_the_woods"], like: ["@mushrooms", "@herbs", "@berries"], dislike: ["@weapons"], hint: "mushrooms: chicken-of-the-woods above all." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Out of my kitchen." },
      first: { say: "Elfleda; I cook here. If it's not mutton, it's mushrooms, and the mushrooms are better. I sell my recipes too, written fair.", options: [{ text: "Show me your recipes. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      ...lessons("lessons", "Lessons? If you've your own knife and you've burnt a few pots already, I'll take you. I don't start anyone from the beginning. I haven't the patience.", [
        { skill: "cooking", to: 10, from: 5, ask: "Teach me", price: 55, done: "Better! Mushrooms dry in the pan first, till they squeak. Mutton slow. And taste it, love, taste it all the way through. You're the only one who can tell the pot what it wants." },
      ]),
      hub: {
        say: [{ if: { at: "market" }, text: "Merewyn's cheese is good this week. What is it?" }, "Yes, love?"],
        options: [{ text: "Show me your recipes. (Trade)", shop: true }, { text: "What do you want from the woods?", goto: "woods" }, { text: "Would you teach me to cook?", if: { skillUnder: ["cooking", 10] }, goto: "lessons" }, { text: "Farewell." }],
      },
      woods: { say: "Mushrooms! Chicken-of-the-woods off a dead oak in Hollin Wood: yellow shelves, eats like fowl. Bring me some and you'll eat free.", do: { tastes: { love: ["chicken_of_the_woods"] } }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
