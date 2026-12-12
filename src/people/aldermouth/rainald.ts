// Rainald, tailor, Amice the clothier's husband (int_ald_clothier).

import type { PersonDef } from "../../talk";

export const rainald: PersonDef = {
  name: "Rainald",
  title: "tailor",
  ties: [{ who: "amice", is: "wife" }],
  looks: { kind: "townsman", variant: "sky_chestnut" },
  day: [
    { from: 7, at: "int_ald_clothier/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 12, at: "int_ald_clothier/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_clothier/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 18, at: "aldermouth/quay", doing: "quay", wander: 3 },
    { from: 21, at: "int_ald_clothier_upper/rainald_bed", sleep: true },
  ],
  asleep: ["...a span and a half at the shoulder..."],
  gifts: { love: ["madder_hose"], like: ["@clothes"], dislike: ["@hides"], hint: "fine hose." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Rainald, tailor. Hold still. No, I'm only measuring you with my eye. Professional habit." }, "Hm?"], options: [{ text: "Farewell." }] } } },
};
