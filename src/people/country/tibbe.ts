// Tibbe, Wigmund and Aediva's boy, potboy at the Holly Bush (int_holly_bush): wants to be a forester
// like Wybert.

import type { PersonDef } from "../../talk";

export const tibbe: PersonDef = {
  name: "Tibbe",
  title: "potboy at the Holly Bush",
  ties: [{ who: "wigmund", is: "father" }, { who: "aediva", is: "mother" }, { who: "wybert", is: "his hero (the forester, in Hillcrest)" }],
  looks: { kind: "village_child", variant: "murrey_dark" },
  day: [
    { from: 7, at: "int_holly_bush/serving", wander: 2, acts: ["work", "talk"] },
    { from: 13, at: "hollin_wood/inn_yard", doing: "yard", wander: 3, acts: ["work"] },
    { from: 16, at: "int_holly_bush/serving", wander: 2, acts: ["work", "talk"] },
    { from: 21, at: "int_holly_bush_chambers/tibbe_bed", sleep: true },
  ],
  asleep: ["...a stag... a twelve-pointer..."],
  gifts: { love: ["hedgerow_pudding", "hunting_bow"], like: ["@trophies", "@berries"], dislike: ["@flowers"], hint: "a bow, to be a forester. Hedgerow pudding." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Tibbe. I'm going to be a forester, like Wybert. He let me hold his bow once." }, "More ale?"], options: [{ text: "Farewell." }] } } },
};
