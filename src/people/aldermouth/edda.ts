// Edda, Aylmer the farmer's daughter (int_ald_farm_b): keeps the house since her mother died.

import type { PersonDef } from "../../talk";

export const edda: PersonDef = {
  name: "Edda",
  title: "the farmer's daughter",
  ties: [{ who: "aylmer", is: "father" }, { who: "cerdic", is: "brother" }, { who: "wulfwynn", is: "neighbour" }],
  looks: { kind: "village_maid", variant: "weld_black" },
  day: [
    { from: 5, at: "int_ald_farm_b/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "aldermouth_fields_east/aylmer_yard", doing: "yard", wander: 3, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_farm_b/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_farm_b/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_farm_b/edda_bed", sleep: true },
  ],
  asleep: ["...the door... is it barred..."],
  gifts: { love: ["@flowers"], like: ["@trinkets", "@food"], dislike: ["@trophies"], hint: "flowers." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { quest: ["fields_bear", "done"] }, text: "You're the one who killed the bear. I sleep now. Thank you." }, { if: { met: false }, text: "Edda. I keep house for Father and Cerdic. Mind the yard; the bear's been in it." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
