// Dodda, ratcatcher (int_ald_dodda): keeps the city's cellars and granaries clear with traps and a
// ferret called Gristle, and drinks in the corner of the Anchor.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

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
  talk: { start: [{ goto: "hub" }], nodes: {
      ...lessons("lessons", "Quiet? Gristle and me do nothing else. Rats hear a cat's whisker. Pay me, and I'll show you where to put your feet.", [
        { skill: "stealth", ask: "Teach me to stalk", price: 25, done: "Heel first, roll to the toe, and never where the light is. Stop when it looks up. Gristle knows. Now you do." },
        { skill: "stealth", to: 12, from: 5, ask: "Teach me your tricks", price: 100, if: { opinion: 15 }, done: "Downwind, low, and slow. Move when it moves; freeze when it freezes. A rat's harder to creep up on than any goblin." },
      ]),
      hub: { say: [{ if: { met: false }, text: "Dodda. Rats. This is Gristle; he's a ferret, and a better man than most. Don't touch him." }, "Wotcher."], options: [{ text: "Teach me to move quiet.", if: { at: "rats" }, goto: "lessons" }, { text: "Farewell." }] } } },
};
