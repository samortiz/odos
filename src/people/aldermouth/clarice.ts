// Clarice, Hugo the wine-merchant's wife (int_ald_vintner). Sells the clothes she has tired of, and buys
// rings and pendants.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

export const clarice: PersonDef = {
  name: "Clarice",
  title: "the wine-merchant's wife",
  ties: [{ who: "hugo", is: "husband" }, { who: "hildegard", is: "friend" }],
  looks: { kind: "goodwife", variant: "sable_flaxen" },
  day: [
    { from: 7, at: "int_ald_vintner/home", doing: "home", wander: 1 },
    { from: 10, at: "aldermouth/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_vintner/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "aldermouth/quay_b", doing: "visiting", wander: 3, acts: ["talk"] },
    { from: 17, at: "int_ald_vintner/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_vintner/clarice_bed", sleep: true },
  ],
  asleep: ["...the blue silk, not the green..."],
  shop: {
    name: "Clarice's Wardrobe",
    kinds: ["clothes"],
    say: ["Worn once, most of it. And if you've a ring or a pendant to sell, do let me see it before Gervase does."],
    sells: [{ item: "madder_tunic" }, { item: "madder_hose" }, { item: "riding_breeches" }, { item: "travellers_coat", opinion: 10 }],
    buys: buys(["bone_charm", "knotwork_ring", "hares_foot_charm", "glowstone_pendant", "amber_amulet", "tarn_pearl_pendant"]),
  },
  gifts: { love: ["@trinkets"], like: ["@flowers", "@clothes"], dislike: ["@fish"], hint: "trinkets." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Clarice; Hugo's wife. Do excuse me, I'm expected at Dame Isabel's." }, "Yes?"],
        options: [
          { text: "May I see what you're parting with? (Trade)", shop: true },
          { text: "What do they wear at Dame Isabel's?", goto: "wear" },
          { text: "Farewell." },
        ],
      },
      wear: {
        say: "Black, dear, at Dame Isabel's; one must. But a ring is allowed, or something at the throat. I buy them when I see them. Hugo thinks they all come from my mother.",
        do: { tastes: { love: ["@trinkets"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
