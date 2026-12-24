// Warin, rope-maker on Mill Lane (int_ald_ropemaker): walks the rope-walk along the lane; sells
// to the boatyard and the ships. Married to Beatrix.
// With his blocks and tackle he brings furnaces, anvils and the like to the player's buildings, and sets them up.

import type { PersonDef } from "../../talk";
import { WORK_OPTIONS, works } from "../works";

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
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Warin. Rope. I walk backwards up this lane twenty times a day. That's the trade. That, and shifting what other men can't lift." }, "Mind the strands."],
        options: [...WORK_OPTIONS, { text: "Farewell." }],
      },
      ...works("warin", {
        none: "Heavy things. Furnaces, anvils, benches. I get them, I haul them, I set them down where they'll stay. But they want a house of your own to stand in.",
        which: "Good rope, three blocks and patience. I've not dropped one yet. Where's it going?",
        what: "What am I lifting?",
        fixture: "Give me {days:fixture}. It'll be standing there when you next come in. If there's no floor for it, I'll leave it with your stores.",
      }),
    },
  },
};
