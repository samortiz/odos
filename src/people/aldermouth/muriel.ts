// Muriel, seamstress on Mill Lane (int_ald_muriel): sews for Amice the clothier; a widow.

import type { PersonDef } from "../../talk";

export const muriel: PersonDef = {
  name: "Muriel",
  title: "seamstress",
  ties: [{ who: "amice", is: "sews for her" }, { who: "beatrix", is: "friend" }],
  looks: { kind: "village_elder", variant: "woad_white2" },
  day: [
    { from: 7, at: "int_ald_muriel/hearth", doing: "sewing", sit: true, acts: ["work"] },
    { from: 11, at: "aldermouth/high_street", doing: "delivering", wander: 3, acts: ["talk"] },
    { from: 13, at: "int_ald_muriel/hearth", doing: "sewing", sit: true, acts: ["work", "talk"] },
    { from: 21, at: "int_ald_muriel/muriel_bed", sleep: true },
  ],
  asleep: ["...a fine seam..."],
  gifts: { love: ["spider_silk"], like: ["@clothes", "@flowers"], dislike: ["@weapons"], hint: "fine thread." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Muriel. I sew for Amice; her name goes on it, my stitches hold it together." }, "Sit, if you like. I'll keep sewing."], options: [{ text: "Farewell." }] } } },
};
