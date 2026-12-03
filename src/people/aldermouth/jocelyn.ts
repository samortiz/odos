// Jocelyn, Eustace's journeyman shipwright (int_ald_boatyard): walks out with Avelina of the Anchor.

import type { PersonDef } from "../../talk";

export const jocelyn: PersonDef = {
  name: "Jocelyn",
  title: "journeyman shipwright",
  ties: [{ who: "eustace", is: "master" }, { who: "avelina", is: "walks out with her" }],
  looks: { kind: "farmer", variant: "green_chestnut" },
  day: [
    { from: 6, at: "aldermouth/slip", doing: "slip", wander: 3, acts: ["work"] },
    { from: 12, at: "int_ald_boatyard/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/slip", doing: "slip", wander: 3, acts: ["work"] },
    { from: 18, at: "int_ald_inn/window_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_ald_boatyard/jocelyn_bed", sleep: true },
  ],
  asleep: ["...Avelina..."],
  gifts: { love: ["knotwork_ring"], like: ["@wood", "@drink"], dislike: ["@herbs"], hint: "a ring, for someone." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Jocelyn. Journeyman. One day I'll build a ship and sail Avelina from the Anchor to anywhere she likes." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
