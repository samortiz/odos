// Lucy, Merewyn the dairywoman's daughter (int_hill_dairy): churns, and dreams of Aldermouth.

import type { PersonDef } from "../../talk";

export const lucy: PersonDef = {
  name: "Lucy",
  title: "the dairywoman's daughter",
  ties: [{ who: "merewyn", is: "mother" }, { who: "alric", is: "friend" }],
  looks: { kind: "village_maid", variant: "fair" },
  day: [
    { from: 6, at: "int_hill_dairy/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 11, at: "hillcrest/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 12, at: "int_hill_dairy/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_dairy/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_hill_dairy/lucy_bed", sleep: true },
  ],
  asleep: ["...the city... ships..."],
  gifts: { love: ["bramble_jelly", "knotwork_ring"], like: ["@trinkets", "@flowers"], dislike: ["@meat"], hint: "a trinket from somewhere far, or bramble jelly." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Lucy. I churn. Every day. Have you been to Aldermouth? Nobody here has, since the Pass closed. I want to see a ship.", options: [{ text: "Not yet.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Farewell." }] },
    },
  },
};
