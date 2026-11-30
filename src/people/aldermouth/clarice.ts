// Clarice, Hugo the wine-merchant's wife (int_ald_vintner).

import type { PersonDef } from "../../talk";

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
  gifts: { love: ["@trinkets"], like: ["@flowers", "@clothes"], dislike: ["@fish"], hint: "trinkets." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Clarice; Hugo's wife. Do excuse me, I'm expected at Dame Isabel's." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
