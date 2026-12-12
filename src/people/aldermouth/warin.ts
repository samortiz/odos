// Warin, rope-maker on Mill Lane (int_ald_ropemaker): walks the rope-walk along the lane; sells
// to the boatyard and the ships. Married to Beatrix.

import type { PersonDef } from "../../talk";

export const warin: PersonDef = {
  name: "Warin",
  title: "rope-maker",
  ties: [{ who: "beatrix", is: "wife" }, { who: "eustace", is: "sells him rope" }],
  looks: { kind: "labourer", variant: "green_black" },
  day: [
    { from: 6, at: "aldermouth/mill_lane", doing: "rope-walk", wander: 6, acts: ["work"] },
    { from: 12, at: "int_ald_ropemaker/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/mill_lane", doing: "rope-walk", wander: 6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/bar_c", doing: "inn", wander: 0.5, acts: ["talk"] },
    { from: 21, at: "int_ald_ropemaker/warin_bed", sleep: true },
  ],
  asleep: ["...lay it right-handed..."],
  gifts: { love: ["nettle_fibre"], like: ["@drink"], dislike: ["@flowers"], hint: "good fibre." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Warin. Rope. I walk backwards up this lane twenty times a day. That's the trade." }, "Mind the strands."], options: [{ text: "Farewell." }] } } },
};
