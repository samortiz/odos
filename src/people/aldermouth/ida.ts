// Ida, Herbert the butcher's wife (int_ald_butcher): makes the sausages and the gossip.

import type { PersonDef } from "../../talk";

export const ida: PersonDef = {
  name: "Ida",
  title: "the butcher's wife",
  ties: [{ who: "herbert", is: "husband" }, { who: "agnes", is: "friend" }],
  looks: { kind: "market_woman", variant: "sable_madder" },
  day: [
    { from: 6, at: "int_ald_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/back_lane", doing: "neighbours", wander: 3, acts: ["talk"] },
    { from: 16, at: "int_ald_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_butcher_upper/ida_bed", sleep: true },
  ],
  asleep: ["...sage and pepper... and a little thyme..."],
  gifts: { love: ["wild_thyme"], like: ["@herbs", "@flowers"], dislike: ["@fish"], hint: "herbs for the sausages." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Ida; Herbert's wife. The sausages are mine. So's the news on Back Lane, mostly." }, "Yes, love?"], options: [{ text: "Farewell." }] } } },
};
