// Dodda, ratcatcher (int_ald_dodda): keeps the city's cellars and granaries clear with traps and a
// ferret called Gristle, and drinks in the corner of the Anchor.

import type { PersonDef } from "../../talk";

export const dodda: PersonDef = {
  name: "Dodda",
  title: "ratcatcher",
  ties: [{ who: "ansel", is: "keeps his mill clear of rats" }],
  looks: { kind: "blacksmith", variant: "red" },
  day: [
    { from: 7, at: "aldermouth/back_lane", doing: "rats", wander: 4, acts: ["work"] },
    { from: 12, at: "int_ald_dodda/home", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/high_street", doing: "rats", wander: 4, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/corner", doing: "inn", wander: 0.5, acts: ["talk"] },
    { from: 22, at: "int_ald_dodda/dodda_bed", sleep: true },
  ],
  asleep: ["...Gristle... get him, Gristle..."],
  gifts: { love: ["rat_tail"], like: ["@drink", "@trophies"], dislike: ["@flowers"], hint: "rat tails, strangely; he collects them." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Dodda. Rats. This is Gristle; he's a ferret, and a better man than most. Don't touch him." }, "Wotcher."], options: [{ text: "Farewell." }] } } },
};
