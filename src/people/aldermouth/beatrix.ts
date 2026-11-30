// Beatrix, Warin the rope-maker's wife (int_ald_ropemaker): spins the yarn.

import type { PersonDef } from "../../talk";

export const beatrix: PersonDef = {
  name: "Beatrix",
  title: "the rope-maker's wife",
  ties: [{ who: "warin", is: "husband" }, { who: "muriel", is: "friend" }],
  looks: { kind: "goodwife", variant: "madder" },
  day: [
    { from: 6, at: "int_ald_ropemaker/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_ropemaker/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_ropemaker/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_ropemaker/beatrix_bed", sleep: true },
  ],
  asleep: ["...spin, spin..."],
  gifts: { love: ["@flowers"], like: ["@food"], dislike: ["@hides"], hint: "flowers." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Beatrix; Warin's wife. I spin, he walks backwards. We get by." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
