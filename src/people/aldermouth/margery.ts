// Margery, washerwoman on Mill Lane (int_ald_margery): washes for the quality of Quay Street at
// the Alder's mouth, and knows their secrets by their linen.

import type { PersonDef } from "../../talk";

export const margery: PersonDef = {
  name: "Margery",
  title: "washerwoman",
  ties: [{ who: "mariot", is: "friend" }, { who: "isabel", is: "washes for her" }],
  looks: { kind: "market_woman", variant: "murrey_cream" },
  day: [
    { from: 6, at: "aldermouth/wash", doing: "washing", wander: 2, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_margery/home", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/quay_b", doing: "delivering", wander: 3, acts: ["talk"] },
    { from: 16, at: "int_ald_margery/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_margery/margery_bed", sleep: true },
  ],
  asleep: ["...wine on the mayor's shirt... again..."],
  gifts: { love: ["@flowers"], like: ["@food", "@drink"], dislike: ["@hides"], hint: "flowers, to sweeten the wash." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Margery. I wash for Quay Street. You'd be amazed what's on a rich man's shirt." }, "Mind the tub."], options: [{ text: "Farewell." }] } } },
};
