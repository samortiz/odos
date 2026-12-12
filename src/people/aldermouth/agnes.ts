// Agnes, Herlewin's wife (int_ald_store).

import type { PersonDef } from "../../talk";

export const agnes: PersonDef = {
  name: "Agnes",
  title: "the grocer's wife",
  ties: [{ who: "herlewin", is: "husband" }, { who: "ida", is: "friend" }],
  looks: { kind: "market_woman", variant: "base" },
  day: [
    { from: 7, at: "int_ald_store/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_store/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_store/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_store_upper/agnes_bed", sleep: true },
  ],
  asleep: ["...the account book..."],
  gifts: { love: ["@flowers"], like: ["@trinkets"], dislike: ["@hides"], hint: "flowers." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Agnes; Herlewin's wife. Don't let him overcharge you. He will." }, "Yes, dear?"], options: [{ text: "Farewell." }] } } },
};
