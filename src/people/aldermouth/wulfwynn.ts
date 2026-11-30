// Wulfwynn, Osgod the farmer's wife (int_ald_farm_a): keeps the dairy.

import type { PersonDef } from "../../talk";

export const wulfwynn: PersonDef = {
  name: "Wulfwynn",
  title: "the farmer's wife",
  ties: [{ who: "osgod", is: "husband" }, { who: "edda", is: "neighbour" }],
  looks: { kind: "goodwife", variant: "murrey_grey" },
  day: [
    { from: 5, at: "int_ald_farm_a/home", doing: "dairy", wander: 1, acts: ["work"] },
    { from: 9, at: "aldermouth_fields_east/osgod_yard", doing: "yard", wander: 3, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_farm_a/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_farm_a/home", doing: "dairy", wander: 1, acts: ["work"] },
    { from: 20, at: "int_ald_farm_a/wulfwynn_bed", sleep: true },
  ],
  asleep: ["...churn... churn..."],
  gifts: { love: ["@flowers"], like: ["@food"], dislike: ["@trophies"], hint: "flowers." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Wulfwynn; Osgod's wife. Have a cup of milk. It's what we've got." }, "Yes, love?"], options: [{ text: "Farewell." }] } } },
};
