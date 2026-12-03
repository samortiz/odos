// Ansel, the miller (int_ald_miller): grinds the fields' corn at the mill on the Alder River. Married to
// Cecilia, with a boy, Jordan.

import type { PersonDef } from "../../talk";

export const ansel: PersonDef = {
  name: "Ansel",
  title: "miller",
  ties: [{ who: "cecilia", is: "wife" }, { who: "jordan", is: "son" }, { who: "walter", is: "sells him flour" }, { who: "aylmer", is: "grinds his corn" }],
  looks: { kind: "farmer", variant: "grey_black" },
  day: [
    { from: 5, at: "int_ald_miller/home", doing: "milling", wander: 1.5, acts: ["work"] },
    { from: 12, at: "int_ald_miller/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_miller/home", doing: "milling", wander: 1.5, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/long_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_miller/ansel_bed", sleep: true },
  ],
  asleep: ["...a sack and a half... the stones are dull..."],
  gifts: { love: ["sweet_porridge", "wild_oats"], like: ["@drink", "@food"], dislike: ["@hides"], hint: "grain; sweet porridge best." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Ansel. Miller. Every loaf in Aldermouth went through my stones. Dodda keeps the rats off; Herlewin keeps the profit." }, "Eh?"], options: [{ text: "Farewell." }] } } },
};
