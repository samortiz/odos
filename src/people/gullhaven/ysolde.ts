// Ysolde, Osmund the shipwright's daughter (int_gull_boatyard): makes and mends the village's
// nets at the bench in the shed, and teases Haldor at the Gull.

import type { PersonDef } from "../../talk";

export const ysolde: PersonDef = {
  name: "Ysolde",
  title: "net-maker",
  ties: [{ who: "osmund", is: "father" }, { who: "haldor", is: "teases him" }, { who: "rose", is: "friend" }],
  looks: { kind: "village_maid", variant: "sky_chestnut" },
  day: [
    { from: 7, at: "int_gull_boatyard/bench", doing: "nets", sit: true, acts: ["work"] },
    { from: 12, at: "int_gull_boatyard/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "gullhaven/harbour", doing: "harbour", wander: 3, acts: ["work", "talk"] },
    { from: 17, at: "int_gull_boatyard/home", doing: "home", wander: 1.5 },
    { from: 21, at: "int_gull_boatyard/ysolde_bed", sleep: true },
  ],
  asleep: ["...knot... and knot..."],
  gifts: { love: ["bramble_jelly", "sea_pinks"], like: ["@flowers", "@trinkets"], dislike: ["@meat"], hint: "sea pinks; every girl in Gullhaven keeps them. Bramble jelly, too." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Leave me alone." },
      first: { say: "Ysolde. I make the nets, Father makes the boats, and between us Gullhaven goes fishing.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "nets" }, text: "Hold this end. No, the other end." }, "Yes?"], options: [{ text: "What about Haldor?", goto: "haldor" }, { text: "Farewell." }] },
      haldor: { say: "Haldor wants to go to sea and daren't tell his mother. I tell him he'd look well in oilskin, to watch him go red. He does go very red.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
