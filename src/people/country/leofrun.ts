// Leofrun, Cynric the charcoal burner's wife (int_charcoal_hut): watches the clamps by day while
// he sleeps, and carries the charcoal to Millbrook.

import type { PersonDef } from "../../talk";

export const leofrun: PersonDef = {
  name: "Leofrun",
  title: "the charcoal burner's wife",
  ties: [{ who: "cynric", is: "husband" }, { who: "osric", is: "carries his charcoal to him (in Millbrook)" }],
  looks: { kind: "goodwife", variant: "grey_black" },
  day: [
    { from: 6, at: "vale_02/clamps", doing: "clamps", wander: 2, acts: ["work", "talk"] },
    { from: 11, at: "int_charcoal_hut/supper", doing: "home", wander: 0.5 },
    { from: 12, at: "vale_03/forge_yard", doing: "millbrook", wander: 2, acts: ["talk"] },
    { from: 15, at: "vale_02/clamps", doing: "clamps", wander: 2, acts: ["work"] },
    { from: 20, at: "int_charcoal_hut/home", doing: "home", wander: 1 },
    { from: 22, at: "int_charcoal_hut/leofrun_bed", sleep: true },
  ],
  asleep: ["...three days and three nights..."],
  gifts: { love: ["green_pottage", "@flowers"], like: ["@food", "@clothes"], dislike: ["charcoal"], hint: "flowers; anything clean. A green pottage, too." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { at: "millbrook" }, text: "Charcoal for Osric. He never says thank you. He pays, though." }, { if: { met: false }, text: "Leofrun; Cynric's wife. I watch the clamps by day, he watches them by night. We meet at supper." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
