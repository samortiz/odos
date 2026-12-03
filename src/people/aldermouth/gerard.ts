// Gerard, fisherman west of Bridge Street (int_ald_gerard), with his wife Mariot.

import type { PersonDef } from "../../talk";

export const gerard: PersonDef = {
  name: "Gerard",
  title: "fisherman",
  ties: [{ who: "mariot", is: "wife" }, { who: "sweyn", is: "fishes with him" }],
  looks: { kind: "farmer", variant: "walnut" },
  day: [
    { from: 5, at: "aldermouth/dock_b", doing: "boats", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ald_gerard/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/dock_a", doing: "boats", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ald_inn/door_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_gerard/gerard_bed", sleep: true },
  ],
  asleep: ["...haul..."],
  gifts: { love: ["baked_fish_with_herbs", "flask_of_mead"], like: ["@drink", "@fish"], dislike: ["@flowers"], hint: "drink, and fish baked with herbs." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Gerard. Fisherman. Not much to say. Fish don't talk, and I've got out of the habit." }, "Eh?"], options: [{ text: "Farewell." }] } } },
};
