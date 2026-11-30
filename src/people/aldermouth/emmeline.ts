// Emmeline, Walter the baker's daughter (int_ald_bakery).

import type { PersonDef } from "../../talk";

export const emmeline: PersonDef = {
  name: "Emmeline",
  title: "the baker's daughter",
  ties: [{ who: "walter", is: "father" }, { who: "avelina", is: "friend" }],
  looks: { kind: "village_maid", variant: "russet_red" },
  day: [
    { from: 5, at: "int_ald_bakery/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market_b", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_bakery/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_bakery/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_bakery/emmeline_bed", sleep: true },
  ],
  asleep: ["...flour in my hair..."],
  gifts: { love: ["@flowers"], like: ["@trinkets"], dislike: ["@fish"], hint: "flowers." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Emmeline; the baker's girl. There's flour in my hair, isn't there. There's always flour in my hair." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
