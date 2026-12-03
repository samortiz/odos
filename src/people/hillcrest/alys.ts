// Alys, Cuthred the drover's wife (int_hill_drover): waits for her man to come home up the Hill
// Road, and makes cheese with Merewyn.

import type { PersonDef } from "../../talk";

export const alys: PersonDef = {
  name: "Alys",
  title: "the drover's wife",
  ties: [{ who: "cuthred", is: "husband" }, { who: "nell", is: "daughter" }, { who: "merewyn", is: "friend" }],
  looks: { kind: "goodwife", variant: "tawny_chestnut" },
  day: [
    { from: 6, at: "int_hill_drover/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "hillcrest/pasture", doing: "dairy", wander: 3, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_drover/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_drover/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_hill_drover/alys_bed", sleep: true },
  ],
  asleep: ["...Cuthred... is that you..."],
  gifts: { love: ["wedge_of_cheese"], like: ["@flowers", "@food"], dislike: ["@weapons"], hint: "cheese, which she makes and still loves." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Alys; Cuthred's wife. He's on the road half the week, and I'm at Merewyn's cows the other half.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Farewell." }] },
    },
  },
};
