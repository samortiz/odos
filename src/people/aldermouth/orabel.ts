// Orabel, Dame Isabel's maid (int_ald_isabel).

import type { PersonDef } from "../../talk";

export const orabel: PersonDef = {
  name: "Orabel",
  title: "Dame Isabel's maid",
  ties: [{ who: "isabel", is: "mistress" }],
  looks: { kind: "village_maid", variant: "fair" },
  day: [
    { from: 6, at: "int_ald_isabel/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "aldermouth/market_b", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ald_isabel/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_isabel/orabel_bed", sleep: true },
  ],
  asleep: ["...yes, my lady..."],
  gifts: { love: ["@flowers"], like: ["@trinkets"], dislike: ["@hides"], hint: "flowers." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Orabel. I serve Dame Isabel. She's kind. A bit sad. Very particular about her linen." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
