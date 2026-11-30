// Alice, Hubert the carpenter's wife (int_ald_carpenter).

import type { PersonDef } from "../../talk";

export const alice: PersonDef = {
  name: "Alice",
  title: "the carpenter's wife",
  ties: [{ who: "hubert", is: "husband" }, { who: "cecilia", is: "friend" }],
  looks: { kind: "goodwife", variant: "weld_brown" },
  day: [
    { from: 6, at: "int_ald_carpenter/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market_b", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_carpenter/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "aldermouth/mill_lane", doing: "neighbours", wander: 3, acts: ["talk"] },
    { from: 17, at: "int_ald_carpenter/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_carpenter/alice_bed", sleep: true },
  ],
  asleep: ["...sawdust in the bed again..."],
  gifts: { love: ["@flowers"], like: ["@food"], dislike: ["@wood"], hint: "flowers; anything but wood." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Alice; Hubert's wife. There's sawdust in everything I own." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
