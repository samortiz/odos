// Wido, Aelfgifu's apprentice in the Mage's Tower (int_ald_tower): sweeps, copies scrolls, and
// sets things on fire, occasionally on purpose.

import type { PersonDef } from "../../talk";

export const wido: PersonDef = {
  name: "Wido",
  title: "the mage's apprentice",
  ties: [{ who: "aelfgifu", is: "mistress" }],
  looks: { kind: "farmer", variant: "russet_fair" },
  day: [
    { from: 7, at: "int_ald_tower/home", doing: "tower", wander: 1, acts: ["work"] },
    { from: 11, at: "aldermouth/tower_steps", doing: "steps", wander: 2 },
    { from: 13, at: "int_ald_tower/home", doing: "tower", wander: 1, acts: ["work"] },
    { from: 22, at: "int_ald_tower_upper/wido_bed", sleep: true },
  ],
  asleep: ["...ignis... no, not ignis..."],
  gifts: { love: ["wisp_light"], like: ["@trinkets"], dislike: ["@herbs"], hint: "something magical; wisp-light." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Wido. Apprentice. Don't touch the blue jar. Or the red one. Actually, don't touch anything." }, "Hm? Oh, it's you."], options: [{ text: "Farewell." }] } } },
};
