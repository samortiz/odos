// Mildred, the baker on Market Street (int_ash_bakery), up before dawn at her oven. A widow
// with a daughter, Ivetta. Trades bread to the Ford House for Edith's pies.

import type { PersonDef } from "../../talk";
import { buys, DISH_IDS } from "../trade";

export const mildred: PersonDef = {
  name: "Mildred",
  title: "baker",
  ties: [{ who: "ivetta", is: "daughter" }, { who: "edith", is: "friend (bread for pies)" }, { who: "hamo", is: "neighbour (she says his shop smells)" }],
  looks: { kind: "goodwife", variant: "tawny_chestnut" },
  day: [
    { from: 4, at: "int_ash_bakery/oven", doing: "baking", wander: 0.6, acts: ["work"] },
    { from: 12, at: "int_ash_bakery/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_bakery/oven", doing: "baking", wander: 0.6, acts: ["work", "talk"] },
    { from: 17, at: "int_ash_bakery/home", doing: "home", wander: 1 },
    { from: 20, at: "int_ash_bakery/mildred_bed", sleep: true },
  ],
  asleep: ["...knock it back... let it rise..."],
  shop: {
    name: "Mildred's Bakehouse",
    kinds: ["bakery"],
    say: ["Fresh this morning, all of it. The pies are Edith's; I only sell them."],
    sells: [{ item: "loaf_of_bread", price: 2 }, { item: "mutton_pie", price: 10 }, { item: "wedge_of_cheese" }],
    buys: [{ item: "wild_oats", each: 2 }, { item: "hazelnuts", each: 2 }, { item: "blackberries", each: 2 }, ...buys(DISH_IDS, 0.6)],
  },
  gifts: { love: ["wild_oats", "blackberries"], like: ["@berries", "@food"], dislike: ["@meat", "@hides"], hint: "berries and oats for her baking. Not raw meat; she has Hamo for a neighbour." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "There's no bread for you." },
      first: {
        say: "Mind, the tray's hot. Mildred. I bake for Ashford, and I've been up since the fourth hour, so if you want conversation you'll buy a loaf first.",
        options: [{ text: "A loaf, then. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "home" }, text: "I've sat down for the first time today. What is it?" }, { if: { opinion: 30 }, text: "There's a bun with your name on it." }, "What'll it be?"],
        options: [
          { text: "Let me see what's baked. (Trade)", shop: true },
          { text: "What do you want from the hedges?", goto: "hedges" },
          { text: "How's Hamo for a neighbour?", goto: "hamo" },
          { text: "Farewell." },
        ],
      },
      hedges: {
        say: "Oats, if you find them wild. Blackberries for the tarts, and hazelnuts for the Christmas loaf. I'll pay a copper or two.",
        do: { tastes: { love: ["wild_oats", "blackberries"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
      hamo: {
        say: "He's a good man, and he keeps his block clean, I'll grant him. But you try selling white bread with a slaughter-yard next door. His Cecily's a dear, mind.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
