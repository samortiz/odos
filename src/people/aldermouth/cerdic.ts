// Cerdic, Aylmer the farmer's son (int_ald_farm_b): minds the pigs, and wants to fight the bear himself.

import type { PersonDef } from "../../talk";

export const cerdic: PersonDef = {
  name: "Cerdic",
  title: "the farmer's son",
  ties: [{ who: "aylmer", is: "father" }, { who: "edda", is: "sister" }],
  looks: { kind: "village_child", variant: "tawny_chestnut" },
  day: [
    { from: 6, at: "aldermouth_fields_east/barn", doing: "pigs", wander: 3, acts: ["work"] },
    { from: 12, at: "int_ald_farm_b/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth_fields_east/aylmer_yard", doing: "yard", wander: 3, acts: ["talk"] },
    { from: 18, at: "int_ald_farm_b/home", doing: "home", wander: 1 },
    { from: 20, at: "int_ald_farm_b/cerdic_bed", sleep: true },
  ],
  asleep: ["...I'll get you, bear..."],
  gifts: { love: ["bear_claw"], like: ["@trophies", "@berries"], dislike: ["@flowers"], hint: "a bear's claw." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Cerdic. I'd kill the bear myself if Father'd let me have the axe." }, "Got a sword? Can I hold it?"], options: [{ text: "Farewell." }] } } },
};
